#include "llama.h"
#include <fcntl.h>
#include <io.h>
#include <stdlib.h>
#include <string.h>

// 只收发匿名管道帧，固定从安装目录加载。每轮清空上下文，仅恢复完全匹配的前缀。
enum { CTX = 16384, BATCH = 512, PREFIX = 512 };
static llama_token tokens[CTX], cached[PREFIX];
static uint8_t *snapshot;
static size_t bytes;
static char prompt[512 * 1024];
static const char *grammar =
    "root ::= object ws\n"
    "object ::= \"{\" ws (pair (\",\" ws pair)*)? \"}\"\n"
    "pair ::= str ws \":\" ws value ws\n"
    "value ::= object | array | str | num | \"true\" | \"false\" | \"null\"\n"
    "array ::= \"[\" ws (value ws (\",\" ws value ws)*)? \"]\"\n"
    "num ::= \"-\"? (\"0\" | [1-9] [0-9]*) (\".\" [0-9]+)? ([eE] [+-]? [0-9]+)?\n"
    "str ::= [\"] ([^\x5c\x5c\"\\x00-\\x1f] | [\\\\] ([\"\\\\/bfnrt] | \"u\" [a-fA-F0-9]{4}))* [\"]\n"
    "ws ::= [ \\t\\n\\r]{0,8}\n";

static int emit(uint32_t length, const char *piece) {
    return fwrite(&length, 4, 1, stdout) && (!piece || fwrite(piece, 1, length, stdout) == length)
        && fflush(stdout) == 0;
}

static int prepare(struct llama_context *ctx, int count) {
    llama_memory_clear(llama_get_memory(ctx), true);
    int i = 0;
    if (count > PREFIX && bytes && !memcmp(cached, tokens, sizeof cached)) {
        if (llama_state_seq_set_data(ctx, snapshot, bytes, 0) == bytes) i = PREFIX;
        else llama_memory_clear(llama_get_memory(ctx), true);
    }
    while (i < count) {
        int n = count - i > BATCH ? BATCH : count - i;
        if (llama_decode(ctx, llama_batch_get_one(tokens+i, n))) return 0;
        i += n;
        if (i == PREFIX && count > i) {
            free(snapshot);
            snapshot = NULL;
            bytes = llama_state_seq_get_size(ctx, 0);
            if (bytes && bytes <= 96 * 1024 * 1024) snapshot = malloc(bytes);
            if (!snapshot || llama_state_seq_get_data(ctx, snapshot, bytes, 0) != bytes) bytes = 0;
            else memcpy(cached, tokens, sizeof cached);
        }
    }
    return 1;
}

int main(void) {
    _setmode(_fileno(stdin), _O_BINARY);
    _setmode(_fileno(stdout), _O_BINARY);
    ggml_backend_load_all_from_path(".");
    llama_backend_init();
    struct llama_model_params mp = llama_model_default_params();
    mp.n_gpu_layers = -1;
    struct llama_model *model = llama_model_load_from_file("model.gguf", mp);
    if (!model) return 2;
    const struct llama_vocab *vocab = llama_model_get_vocab(model);
    struct llama_context_params params = llama_context_default_params();
    params.n_ctx = CTX;
    params.n_batch = BATCH;
    struct llama_context *ctx = llama_init_from_model(model, params);
    if (!ctx) return 3;
    uint32_t header[3];
    while (fread(header, sizeof header, 1, stdin)) {
        uint32_t len = header[0], limit = header[1];
        if (!len || len > sizeof prompt || !limit || limit > 4096 || header[2] > 1 ||
            fread(prompt, 1, len, stdin) != len) return 4;
        int n = llama_tokenize(vocab, prompt, len, tokens, CTX, false, true);
        if (n <= 0 || n + limit > CTX) {
            if (!emit(UINT32_MAX-1, NULL)) break;
            continue;
        }
        if (!prepare(ctx, n)) return 5;
        struct llama_sampler *s = llama_sampler_chain_init(llama_sampler_chain_default_params());
        if (header[2]) {
            struct llama_sampler *g = llama_sampler_init_grammar(vocab, grammar, "root");
            if (!g) return 6;
            llama_sampler_chain_add(s, g);
        }
        llama_sampler_chain_add(s, llama_sampler_init_top_k(40));
        llama_sampler_chain_add(s, llama_sampler_init_top_p(0.95f, 1));
        llama_sampler_chain_add(s, llama_sampler_init_temp(0.75f));
        llama_sampler_chain_add(s, llama_sampler_init_dist(LLAMA_DEFAULT_SEED));
        int done = 0;
        for (uint32_t i = 0; i < limit; ++i) {
            llama_token token = llama_sampler_sample(s, ctx, -1);
            if (llama_vocab_is_eog(vocab, token)) { done = 1; break; }
            char piece[4096];
            int size = llama_token_to_piece(vocab, token, piece, sizeof piece, 0, false);
            if (size < 0 || (size && !emit(size, piece))) return 7;
            if (llama_decode(ctx, llama_batch_get_one(&token, 1))) return 8;
        }
        llama_sampler_free(s);
        if (!emit(done ? 0 : UINT32_MAX, NULL)) break;
    }
    free(snapshot);
    llama_free(ctx);
    llama_model_free(model);
    llama_backend_free();
    return 0;
}

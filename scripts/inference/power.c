#include <windows.h>
#include <shellapi.h>
#include <stdio.h>

// 只读取系统通知状态，不枚举窗口、进程或屏幕内容。
int main(void) {
    int previous = -1;
    HANDLE input = GetStdHandle(STD_INPUT_HANDLE);
    for (;;) {
        QUERY_USER_NOTIFICATION_STATE status;
        int quiet = SUCCEEDED(SHQueryUserNotificationState(&status)) &&
            (status == QUNS_RUNNING_D3D_FULL_SCREEN || status == QUNS_PRESENTATION_MODE || status == QUNS_BUSY);
        if (quiet != previous) {
            if (putchar(quiet ? '1' : '0') == EOF || fflush(stdout)) break;
            previous = quiet;
        }
        Sleep(4000);
        DWORD available;
        if (!PeekNamedPipe(input, NULL, 0, NULL, &available, NULL)) break;
    }
    return 0;
}

const { searchContinuity } = require('./continuity-engine');

function registerPlanningIpc({
  ipcMain, publicContinuity, data, addProject, updateProject, deleteProject, addProjectStep,
  updateProjectStep, deleteProjectStep, addHabit, updateHabit, deleteHabit, checkInHabit
}) {
  ipcMain.handle('chat:get-continuity', () => publicContinuity());

  ipcMain.handle('chat:search-continuity', (_event, input) => (
    searchContinuity(data.memory, input?.query, { type: input?.type, limit: input?.limit })
  ));

  ipcMain.handle('chat:add-project', (_event, input) => addProject(input));

  ipcMain.handle('chat:update-project', (_event, id, input) => updateProject(id, input));

  ipcMain.handle('chat:delete-project', (_event, id) => deleteProject(id));

  ipcMain.handle('chat:add-project-step', (_event, projectId, input) => addProjectStep(projectId, input));

  ipcMain.handle('chat:update-project-step', (_event, projectId, stepId, input) => (
    updateProjectStep(projectId, stepId, input)
  ));

  ipcMain.handle('chat:delete-project-step', (_event, projectId, stepId) => (
    deleteProjectStep(projectId, stepId)
  ));

  ipcMain.handle('chat:add-habit', (_event, input) => addHabit(input));

  ipcMain.handle('chat:update-habit', (_event, id, input) => updateHabit(id, input));

  ipcMain.handle('chat:delete-habit', (_event, id) => deleteHabit(id));

  ipcMain.handle('chat:check-in-habit', (_event, id, input) => checkInHabit(id, input));
}

module.exports = { registerPlanningIpc };

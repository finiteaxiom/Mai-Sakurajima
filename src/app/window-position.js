'use strict';

function createWindowPosition(screen, width, height) {
  function positionIsVisible(position) {
    if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) {
      return false;
    }
    return screen.getAllDisplays().some((display) => {
      const area = display.workArea;
      return position.x < area.x + area.width
        && position.x + width > area.x
        && position.y < area.y + area.height
        && position.y + height > area.y;
    });
  }

  function defaultPosition() {
    const area = screen.getPrimaryDisplay().workArea;
    return {
      x: area.x + area.width - width - 34,
      y: area.y + area.height - height - 22
    };
  }

  function clampToDisplays(x, y) {
    const cursorDisplay = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const area = cursorDisplay.workArea;
    return {
      x: Math.round(Math.max(area.x - 24, Math.min(x, area.x + area.width - width + 24))),
      y: Math.round(Math.max(area.y, Math.min(y, area.y + area.height - height + 24)))
    };
  }
  return { positionIsVisible, defaultPosition, clampToDisplays };
}

module.exports = { createWindowPosition };

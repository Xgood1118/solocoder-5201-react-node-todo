const userTasks = new Map();
const userFollows = new Map();
const tagStats = new Map();
let taskIdCounter = 0;
let subtaskIdCounter = 0;

const normalizeTitle = (title) => {
  return title
    .replace(/\s+/g, '')
    .replace(/[，。；：！？、""''（）()【】\[\]《》<>]/g, '')
    .toLowerCase();
};

const checkDuplicate = (userId, title) => {
  const normalized = normalizeTitle(title);
  const userTaskMap = userTasks.get(userId);
  if (!userTaskMap) return null;

  const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;

  for (const task of userTaskMap.values()) {
    if (task.normalizedTitle === normalized && task.createdAt > fiveMinutesAgo) {
      return task.id;
    }
  }
  return null;
};

const generateTaskId = () => {
  taskIdCounter++;
  return `task_${taskIdCounter}_${Date.now()}`;
};

const generateSubtaskId = () => {
  subtaskIdCounter++;
  return `subtask_${subtaskIdCounter}_${Date.now()}`;
};

const getUserTasks = (userId) => {
  if (!userTasks.has(userId)) {
    userTasks.set(userId, new Map());
  }
  return userTasks.get(userId);
};

const getUserFollows = (userId) => {
  if (!userFollows.has(userId)) {
    userFollows.set(userId, new Set());
  }
  return userFollows.get(userId);
};

const updateTagStats = (oldTags, newTags) => {
  oldTags.forEach(tag => {
    if (!newTags.includes(tag)) {
      const count = tagStats.get(tag) || 0;
      if (count > 1) {
        tagStats.set(tag, count - 1);
      } else {
        tagStats.delete(tag);
      }
    }
  });

  newTags.forEach(tag => {
    if (!oldTags.includes(tag)) {
      tagStats.set(tag, (tagStats.get(tag) || 0) + 1);
    }
  });
};

const addHistory = (task, action, userId, details = {}) => {
  task.history.push({
    id: `hist_${Date.now()}_${Math.random()}`,
    action,
    userId,
    timestamp: new Date().toISOString(),
    details
  });
};

const addTimeline = (task, type, userId, content = '') => {
  task.timeline.push({
    id: `tl_${Date.now()}_${Math.random()}`,
    type,
    userId,
    content,
    timestamp: new Date().toISOString()
  });
};

module.exports = {
  userTasks,
  userFollows,
  tagStats,
  normalizeTitle,
  checkDuplicate,
  generateTaskId,
  generateSubtaskId,
  getUserTasks,
  getUserFollows,
  updateTagStats,
  addHistory,
  addTimeline
};

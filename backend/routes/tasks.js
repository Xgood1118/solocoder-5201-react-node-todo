const express = require('express');
const router = express.Router();
const {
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
} = require('../store');

const DEFAULT_USER_ID = 'user_1';

const getUserId = (req) => {
  return req.headers['x-user-id'] || DEFAULT_USER_ID;
};

const hasPermission = (task, userId) => {
  return task.createdBy === userId || task.collaborators.includes(userId);
};

const getAllAccessibleTasks = (userId) => {
  const allTasks = [];
  for (const [creatorId, taskMap] of userTasks.entries()) {
    for (const task of taskMap.values()) {
      if (creatorId === userId || task.collaborators.includes(userId)) {
        allTasks.push(task);
      }
    }
  }
  return allTasks;
};

const filterTasks = (tasks, filters) => {
  let result = [...tasks];
  const { status, priority, dueBefore, search, tags, filterType, userId } = filters;

  if (status) {
    result = result.filter(t => t.status === status);
  }

  if (priority) {
    result = result.filter(t => t.priority === priority);
  }

  if (dueBefore) {
    result = result.filter(t => t.dueDate && t.dueDate <= dueBefore);
  }

  if (search) {
    const searchLower = search.toLowerCase();
    result = result.filter(t =>
      t.title.toLowerCase().includes(searchLower) ||
      t.description.toLowerCase().includes(searchLower)
    );
  }

  if (tags && tags.length > 0) {
    result = result.filter(t => tags.some(tag => t.tags.includes(tag)));
  }

  if (filterType && userId) {
    switch (filterType) {
      case 'created':
        result = result.filter(t => t.createdBy === userId);
        break;
      case 'responsible':
        result = result.filter(t => t.responsible === userId);
        break;
      case 'collaborator':
        result = result.filter(t => t.collaborators.includes(userId) && t.createdBy !== userId);
        break;
      case 'following':
        const followed = getUserFollows(userId);
        result = result.filter(t => followed.has(t.id));
        break;
    }
  }

  return result;
};

const sortTasks = (tasks, sortBy, sortOrder) => {
  const result = [...tasks];
  const order = sortOrder === 'desc' ? -1 : 1;

  result.sort((a, b) => {
    switch (sortBy) {
      case 'priority':
        const priorityOrder = { high: 3, medium: 2, low: 1 };
        return (priorityOrder[a.priority] - priorityOrder[b.priority]) * order;
      case 'dueDate':
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return (new Date(a.dueDate) - new Date(b.dueDate)) * order;
      case 'createdAt':
        return (a.createdAt - b.createdAt) * order;
      default:
        return (b.createdAt - a.createdAt);
    }
  });

  return result;
};

const paginate = (tasks, page, size) => {
  const start = (page - 1) * size;
  const end = start + size;
  return {
    list: tasks.slice(start, end),
    total: tasks.length,
    page,
    size
  };
};

router.get('/', (req, res) => {
  const userId = getUserId(req);
  const {
    status,
    priority,
    dueBefore,
    search,
    tags,
    filterType,
    sortBy = 'createdAt',
    sortOrder = 'desc',
    page = 1,
    size = 20
  } = req.query;

  let tasks = getAllAccessibleTasks(userId);

  tasks = filterTasks(tasks, {
    status,
    priority,
    dueBefore,
    search,
    tags: tags ? tags.split(',') : [],
    filterType,
    userId
  });

  tasks = sortTasks(tasks, sortBy, sortOrder);

  const result = paginate(tasks, parseInt(page), parseInt(size));

  res.json({
    code: 0,
    message: 'success',
    data: result
  });
});

router.get('/overview', (req, res) => {
  const userId = getUserId(req);
  const tasks = getAllAccessibleTasks(userId);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

  const dueToday = tasks.filter(t => {
    if (!t.dueDate || t.status === 'completed' || t.status === 'cancelled') return false;
    const due = new Date(t.dueDate);
    return due >= todayStart && due < todayEnd;
  }).length;

  const overdue = tasks.filter(t => {
    if (!t.dueDate || t.status === 'completed' || t.status === 'cancelled') return false;
    return new Date(t.dueDate) < now;
  }).length;

  res.json({
    code: 0,
    message: 'success',
    data: { dueToday, overdue }
  });
});

router.get('/tags', (req, res) => {
  const tags = [];
  for (const [name, count] of tagStats.entries()) {
    tags.push({ name, count });
  }
  res.json({ code: 0, message: 'success', data: tags });
});

router.get('/:id', (req, res) => {
  const userId = getUserId(req);
  const { id } = req.params;

  for (const taskMap of userTasks.values()) {
    const task = taskMap.get(id);
    if (task && hasPermission(task, userId)) {
      return res.json({ code: 0, message: 'success', data: task });
    }
  }

  res.status(404).json({ code: 1, message: 'Task not found', data: null });
});

router.post('/', (req, res) => {
  const userId = getUserId(req);
  const { title, description = '', priority = 'medium', dueDate, tags = [], reminders = [], responsible } = req.body;

  if (!title || title.trim() === '') {
    return res.status(400).json({ code: 1, message: 'Title is required', data: null });
  }

  const duplicateId = checkDuplicate(userId, title);
  if (duplicateId) {
    const userTaskMap = getUserTasks(userId);
    const duplicateTask = userTaskMap.get(duplicateId);
    return res.json({
      code: 0,
      message: 'Duplicate task detected',
      data: { ...duplicateTask, duplicate: true }
    });
  }

  const taskId = generateTaskId();
  const now = Date.now();

  const task = {
    id: taskId,
    title: title.trim(),
    normalizedTitle: normalizeTitle(title),
    description,
    priority,
    dueDate: dueDate || null,
    status: 'pending',
    subtasks: [],
    comments: [],
    history: [],
    timeline: [],
    tags,
    reminders,
    collaborators: [],
    createdBy: userId,
    responsible: responsible || userId,
    createdAt: now,
    updatedAt: now
  };

  addHistory(task, 'create', userId, { status: 'pending' });
  addTimeline(task, 'create', userId, '创建了任务');

  updateTagStats([], tags);

  const userTaskMap = getUserTasks(userId);
  userTaskMap.set(taskId, task);

  res.json({ code: 0, message: 'success', data: task });
});

router.put('/:id', (req, res) => {
  const userId = getUserId(req);
  const { id } = req.params;
  const { title, description, priority, dueDate, status, tags, reminders, responsible, collaborators } = req.body;

  for (const taskMap of userTasks.values()) {
    const task = taskMap.get(id);
    if (task && hasPermission(task, userId)) {
      const oldTags = [...task.tags];

      if (title !== undefined) {
        task.title = title.trim();
        task.normalizedTitle = normalizeTitle(title);
      }
      if (description !== undefined) task.description = description;
      if (priority !== undefined) task.priority = priority;
      if (dueDate !== undefined) task.dueDate = dueDate;
      if (status !== undefined && status !== task.status) {
        addHistory(task, 'status_change', userId, { oldStatus: task.status, newStatus: status });
        addTimeline(task, 'status', userId, `将状态从 ${task.status} 改为 ${status}`);
        task.status = status;
      }
      if (tags !== undefined) {
        task.tags = tags;
        updateTagStats(oldTags, tags);
      }
      if (reminders !== undefined) task.reminders = reminders;
      if (responsible !== undefined) task.responsible = responsible;
      if (collaborators !== undefined) task.collaborators = collaborators;

      task.updatedAt = Date.now();

      return res.json({ code: 0, message: 'success', data: task });
    }
  }

  res.status(404).json({ code: 1, message: 'Task not found', data: null });
});

router.delete('/:id', (req, res) => {
  const userId = getUserId(req);
  const { id } = req.params;

  for (const [creatorId, taskMap] of userTasks.entries()) {
    const task = taskMap.get(id);
    if (task && creatorId === userId) {
      updateTagStats(task.tags, []);
      taskMap.delete(id);

      for (const [, follows] of userFollows.entries()) {
        follows.delete(id);
      }

      return res.json({ code: 0, message: 'success', data: null });
    }
  }

  res.status(404).json({ code: 1, message: 'Task not found or no permission', data: null });
});

router.post('/batch', (req, res) => {
  const userId = getUserId(req);
  const { ids, action, status, priority } = req.body;
  const success = [];
  const failed = [];

  for (const id of ids) {
    let found = false;
    for (const [creatorId, taskMap] of userTasks.entries()) {
      const task = taskMap.get(id);
      if (task && hasPermission(task, userId)) {
        found = true;

        switch (action) {
          case 'status':
            if (status && status !== task.status) {
              addHistory(task, 'status_change', userId, { oldStatus: task.status, newStatus: status });
              addTimeline(task, 'status', userId, `将状态从 ${task.status} 改为 ${status}`);
              task.status = status;
              task.updatedAt = Date.now();
            }
            break;
          case 'priority':
            if (priority) {
              task.priority = priority;
              task.updatedAt = Date.now();
            }
            break;
          case 'delete':
            if (creatorId === userId) {
              updateTagStats(task.tags, []);
              taskMap.delete(id);
              for (const [, follows] of userFollows.entries()) {
                follows.delete(id);
              }
            } else {
              failed.push({ id, reason: 'No permission to delete' });
              continue;
            }
            break;
        }

        success.push(id);
        break;
      }
    }
    if (!found) {
      failed.push({ id, reason: 'Task not found or no permission' });
    }
  }

  res.json({
    code: failed.length > 0 ? 2 : 0,
    message: failed.length > 0 ? 'Partial success' : 'success',
    data: { success, failed }
  });
});

router.post('/:id/follow', (req, res) => {
  const userId = getUserId(req);
  const { id } = req.params;

  for (const taskMap of userTasks.values()) {
    const task = taskMap.get(id);
    if (task && hasPermission(task, userId)) {
      const follows = getUserFollows(userId);
      follows.add(id);
      addTimeline(task, 'follow', userId, '关注了任务');
      return res.json({ code: 0, message: 'success', data: { followed: true } });
    }
  }

  res.status(404).json({ code: 1, message: 'Task not found', data: null });
});

router.post('/:id/unfollow', (req, res) => {
  const userId = getUserId(req);
  const { id } = req.params;

  for (const taskMap of userTasks.values()) {
    const task = taskMap.get(id);
    if (task) {
      const follows = getUserFollows(userId);
      follows.delete(id);
      addTimeline(task, 'unfollow', userId, '取消关注了任务');
      return res.json({ code: 0, message: 'success', data: { followed: false } });
    }
  }

  res.status(404).json({ code: 1, message: 'Task not found', data: null });
});

router.get('/:id/followed', (req, res) => {
  const userId = getUserId(req);
  const { id } = req.params;
  const follows = getUserFollows(userId);
  res.json({ code: 0, message: 'success', data: { followed: follows.has(id) } });
});

router.post('/:id/subtasks', (req, res) => {
  const userId = getUserId(req);
  const { id } = req.params;
  const { title } = req.body;

  if (!title || title.trim() === '') {
    return res.status(400).json({ code: 1, message: 'Title is required', data: null });
  }

  for (const taskMap of userTasks.values()) {
    const task = taskMap.get(id);
    if (task && hasPermission(task, userId)) {
      const subtask = {
        id: generateSubtaskId(),
        title: title.trim(),
        completed: false,
        createdAt: Date.now()
      };

      task.subtasks.push(subtask);
      task.updatedAt = Date.now();
      addTimeline(task, 'subtask', userId, `添加了子任务: ${title}`);

      return res.json({ code: 0, message: 'success', data: subtask });
    }
  }

  res.status(404).json({ code: 1, message: 'Task not found', data: null });
});

router.patch('/:id/subtasks/:sid', (req, res) => {
  const userId = getUserId(req);
  const { id, sid } = req.params;
  const { completed } = req.body;

  for (const taskMap of userTasks.values()) {
    const task = taskMap.get(id);
    if (task && hasPermission(task, userId)) {
      const subtask = task.subtasks.find(s => s.id === sid);
      if (subtask) {
        subtask.completed = completed;
        task.updatedAt = Date.now();
        addTimeline(task, 'subtask', userId, `${completed ? '完成' : '取消完成'}了子任务: ${subtask.title}`);
        return res.json({ code: 0, message: 'success', data: subtask });
      }
    }
  }

  res.status(404).json({ code: 1, message: 'Subtask not found', data: null });
});

router.delete('/:id/subtasks/:sid', (req, res) => {
  const userId = getUserId(req);
  const { id, sid } = req.params;

  for (const taskMap of userTasks.values()) {
    const task = taskMap.get(id);
    if (task && hasPermission(task, userId)) {
      const index = task.subtasks.findIndex(s => s.id === sid);
      if (index > -1) {
        const subtask = task.subtasks[index];
        task.subtasks.splice(index, 1);
        task.updatedAt = Date.now();
        addTimeline(task, 'subtask', userId, `删除了子任务: ${subtask.title}`);
        return res.json({ code: 0, message: 'success', data: null });
      }
    }
  }

  res.status(404).json({ code: 1, message: 'Subtask not found', data: null });
});

router.post('/:id/comments', (req, res) => {
  const userId = getUserId(req);
  const { id } = req.params;
  const { content, author } = req.body;

  if (!content || !author) {
    return res.status(400).json({ code: 1, message: 'Content and author are required', data: null });
  }

  for (const taskMap of userTasks.values()) {
    const task = taskMap.get(id);
    if (task && hasPermission(task, userId)) {
      const comment = {
        id: `comment_${Date.now()}`,
        content,
        author,
        userId,
        timestamp: new Date().toISOString()
      };

      task.comments.push(comment);
      task.updatedAt = Date.now();
      addTimeline(task, 'comment', userId, `留言: ${content}`);

      return res.json({ code: 0, message: 'success', data: comment });
    }
  }

  res.status(404).json({ code: 1, message: 'Task not found', data: null });
});

router.get('/export/csv', (req, res) => {
  const userId = getUserId(req);
  const { status, priority, dueBefore, search, tags, filterType } = req.query;

  let tasks = getAllAccessibleTasks(userId);

  tasks = filterTasks(tasks, {
    status,
    priority,
    dueBefore,
    search,
    tags: tags ? tags.split(',') : [],
    filterType,
    userId
  });

  const headers = ['ID', '标题', '描述', '优先级', '状态', '截止时间', '标签', '创建时间'];
  const rows = tasks.map(t => [
    t.id,
    `"${t.title.replace(/"/g, '""')}"`,
    `"${t.description.replace(/"/g, '""')}"`,
    t.priority,
    t.status,
    t.dueDate || '',
    t.tags.join(';'),
    new Date(t.createdAt).toISOString()
  ]);

  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="tasks.csv"');
  res.send('\uFEFF' + csv);
});

module.exports = router;

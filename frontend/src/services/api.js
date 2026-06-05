const API_BASE = '/api';

const USER_ID = 'user_1';

const headers = {
  'Content-Type': 'application/json',
  'X-User-Id': USER_ID
};

const handleResponse = async (res) => {
  const data = await res.json();
  if (data.code !== 0 && data.code !== 2) {
    throw new Error(data.message || '请求失败');
  }
  return data;
};

export const taskApi = {
  getTasks: async (params = {}) => {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '' && value !== null) {
        searchParams.append(key, value);
      }
    });
    const res = await fetch(`${API_BASE}/tasks?${searchParams}`, { headers });
    return handleResponse(res);
  },

  getTask: async (id) => {
    const res = await fetch(`${API_BASE}/tasks/${id}`, { headers });
    return handleResponse(res);
  },

  createTask: async (task) => {
    const res = await fetch(`${API_BASE}/tasks`, {
      method: 'POST',
      headers,
      body: JSON.stringify(task)
    });
    return handleResponse(res);
  },

  updateTask: async (id, task) => {
    const res = await fetch(`${API_BASE}/tasks/${id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(task)
    });
    return handleResponse(res);
  },

  deleteTask: async (id) => {
    const res = await fetch(`${API_BASE}/tasks/${id}`, {
      method: 'DELETE',
      headers
    });
    return handleResponse(res);
  },

  batchAction: async (ids, action, data = {}) => {
    const res = await fetch(`${API_BASE}/tasks/batch`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ ids, action, ...data })
    });
    return handleResponse(res);
  },

  getOverview: async () => {
    const res = await fetch(`${API_BASE}/tasks/overview`, { headers });
    return handleResponse(res);
  },

  getTags: async () => {
    const res = await fetch(`${API_BASE}/tasks/tags`, { headers });
    return handleResponse(res);
  },

  followTask: async (id) => {
    const res = await fetch(`${API_BASE}/tasks/${id}/follow`, {
      method: 'POST',
      headers
    });
    return handleResponse(res);
  },

  unfollowTask: async (id) => {
    const res = await fetch(`${API_BASE}/tasks/${id}/unfollow`, {
      method: 'POST',
      headers
    });
    return handleResponse(res);
  },

  isFollowed: async (id) => {
    const res = await fetch(`${API_BASE}/tasks/${id}/followed`, { headers });
    return handleResponse(res);
  },

  addSubtask: async (taskId, title) => {
    const res = await fetch(`${API_BASE}/tasks/${taskId}/subtasks`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ title })
    });
    return handleResponse(res);
  },

  updateSubtask: async (taskId, subtaskId, completed) => {
    const res = await fetch(`${API_BASE}/tasks/${taskId}/subtasks/${subtaskId}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ completed })
    });
    return handleResponse(res);
  },

  deleteSubtask: async (taskId, subtaskId) => {
    const res = await fetch(`${API_BASE}/tasks/${taskId}/subtasks/${subtaskId}`, {
      method: 'DELETE',
      headers
    });
    return handleResponse(res);
  },

  addComment: async (taskId, content, author) => {
    const res = await fetch(`${API_BASE}/tasks/${taskId}/comments`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ content, author })
    });
    return handleResponse(res);
  },

  exportCSV: async (params = {}) => {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '' && value !== null) {
        searchParams.append(key, value);
      }
    });
    window.open(`${API_BASE}/tasks/export/csv?${searchParams}`, '_blank');
  }
};

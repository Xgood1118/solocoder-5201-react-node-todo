import { useReducer, useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { taskApi } from '../services/api';
import { taskReducer, initialState, ACTION_TYPES } from '../store/taskReducer';
import { ToastProvider, useToast } from '../components/Toast';
import CreateTaskModal from '../components/CreateTaskModal';

const TABS = [
  { key: '', label: '全部任务' },
  { key: 'today', label: '今天到期' },
  { key: 'week', label: '本周到期' },
  { key: 'overdue', label: '已逾期' },
  { key: 'created', label: '我创建的' },
  { key: 'responsible', label: '我负责的' },
  { key: 'collaborator', label: '我协作的' },
  { key: 'following', label: '我关注的' }
];

const STATUS_OPTIONS = [
  { value: '', label: '全部状态' },
  { value: 'pending', label: '待办' },
  { value: 'in-progress', label: '进行中' },
  { value: 'completed', label: '已完成' },
  { value: 'cancelled', label: '已取消' }
];

const PRIORITY_OPTIONS = [
  { value: '', label: '全部优先级' },
  { value: 'high', label: '高' },
  { value: 'medium', label: '中' },
  { value: 'low', label: '低' }
];

const formatDate = (dateStr) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const isOverdue = (task) => {
  if (!task.dueDate || task.status === 'completed' || task.status === 'cancelled') return false;
  return new Date(task.dueDate) < new Date();
};

const isDueToday = (task) => {
  if (!task.dueDate || task.status === 'completed' || task.status === 'cancelled') return false;
  const now = new Date();
  const due = new Date(task.dueDate);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return due >= todayStart && due < todayEnd;
};

const getStatusLabel = (status) => {
  const labels = {
    'pending': '待办',
    'in-progress': '进行中',
    'completed': '已完成',
    'cancelled': '已取消'
  };
  return labels[status] || status;
};

const getPriorityLabel = (priority) => {
  const labels = { 'high': '高', 'medium': '中', 'low': '低' };
  return labels[priority] || priority;
};

const TaskListContent = () => {
  const [state, dispatch] = useReducer(taskReducer, initialState);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [activeTab, setActiveTab] = useState('');
  const [batchAction, setBatchAction] = useState('');
  const { showToast } = useToast();
  const navigate = useNavigate();

  const getTabFilters = useCallback((tabKey) => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString();
    const weekEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7).toISOString();

    switch (tabKey) {
      case 'today':
        return { dueBefore: todayEnd, status: '' };
      case 'week':
        return { dueBefore: weekEnd, status: '' };
      case 'overdue':
        return { dueBefore: todayStart, status: '' };
      case 'created':
      case 'responsible':
      case 'collaborator':
      case 'following':
        return { filterType: tabKey };
      default:
        return {};
    }
  }, []);

  const fetchTasks = useCallback(async () => {
    dispatch({ type: ACTION_TYPES.SET_LOADING, payload: true });
    try {
      const tabFilters = getTabFilters(activeTab);
      const params = {
        ...state.filters,
        ...tabFilters,
        page: state.page,
        size: state.size,
        tags: state.filters.tags.join(',')
      };
      const res = await taskApi.getTasks(params);
      dispatch({ type: ACTION_TYPES.SET_TASKS, payload: res.data });
    } catch (err) {
      dispatch({ type: ACTION_TYPES.SET_ERROR, payload: err.message });
      showToast(err.message, 'error');
    }
  }, [state.filters, state.page, state.size, activeTab, getTabFilters, showToast]);

  const fetchOverview = useCallback(async () => {
    try {
      const res = await taskApi.getOverview();
      dispatch({ type: ACTION_TYPES.SET_OVERVIEW, payload: res.data });
    } catch (err) {
      console.error('Failed to fetch overview:', err);
    }
  }, []);

  const fetchTags = useCallback(async () => {
    try {
      const res = await taskApi.getTags();
      dispatch({ type: ACTION_TYPES.SET_TAGS, payload: res.data });
    } catch (err) {
      console.error('Failed to fetch tags:', err);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
    fetchOverview();
    fetchTags();
  }, [fetchTasks, fetchOverview, fetchTags]);

  const handleTabChange = (tabKey) => {
    setActiveTab(tabKey);
    dispatch({ type: ACTION_TYPES.SET_FILTERS, payload: {} });
  };

  const handleSearch = (e) => {
    dispatch({ type: ACTION_TYPES.SET_FILTERS, payload: { search: e.target.value } });
  };

  const handleFilterChange = (key, value) => {
    dispatch({ type: ACTION_TYPES.SET_FILTERS, payload: { [key]: value } });
  };

  const handleTagToggle = (tag) => {
    const newTags = state.filters.tags.includes(tag)
      ? state.filters.tags.filter(t => t !== tag)
      : [...state.filters.tags, tag];
    dispatch({ type: ACTION_TYPES.SET_FILTERS, payload: { tags: newTags } });
  };

  const handlePageChange = (newPage) => {
    dispatch({ type: ACTION_TYPES.SET_PAGE, payload: newPage });
  };

  const handleTaskClick = (taskId) => {
    navigate(`/task/${taskId}`);
  };

  const handleSelectAll = (checked) => {
    dispatch({ type: ACTION_TYPES.SELECT_ALL, payload: checked });
  };

  const handleSelectTask = (taskId, e) => {
    e.stopPropagation();
    dispatch({ type: ACTION_TYPES.TOGGLE_SELECT, payload: taskId });
  };

  const handleBatchAction = async (action) => {
    if (state.selectedIds.length === 0) {
      showToast('请先选择任务', 'warning');
      return;
    }

    let data = {};
    if (action === 'status') {
      data = { status: batchAction };
    } else if (action === 'priority') {
      data = { priority: batchAction };
    }

    try {
      const res = await taskApi.batchAction(state.selectedIds, action, data);
      dispatch({ type: ACTION_TYPES.BATCH_UPDATE, payload: { success: res.data.success, action } });

      if (res.data.failed?.length > 0) {
        showToast(`部分操作失败：${res.data.failed.length} 个任务`, 'warning');
      } else {
        showToast('批量操作成功', 'success');
      }

      fetchTasks();
      fetchOverview();
      setBatchAction('');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleExport = () => {
    const tabFilters = getTabFilters(activeTab);
    const params = {
      ...state.filters,
      ...tabFilters,
      tags: state.filters.tags.join(',')
    };
    taskApi.exportCSV(params);
    showToast('正在导出 CSV...', 'success');
  };

  const totalPages = Math.ceil(state.total / state.size);

  return (
    <div className="container">
      <div className="header">
        <h1>📋 待办任务管理</h1>
        <p>团队早会同步，统一收拢任务</p>
      </div>

      <div className="overview-cards">
        <div className="overview-card warning">
          <h3>今天到期</h3>
          <div className="number">{state.overview.dueToday}</div>
        </div>
        <div className="overview-card danger">
          <h3>已逾期</h3>
          <div className="number">{state.overview.overdue}</div>
        </div>
        <div className="overview-card">
          <h3>任务总数</h3>
          <div className="number">{state.total}</div>
        </div>
      </div>

      <div className="tabs">
        {TABS.map(tab => (
          <button
            key={tab.key}
            className={`tab ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => handleTabChange(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="toolbar">
        <input
          type="text"
          className="search-input"
          placeholder="搜索标题或备注..."
          value={state.filters.search}
          onChange={handleSearch}
        />
        <select
          className="filter-select"
          value={state.filters.status}
          onChange={(e) => handleFilterChange('status', e.target.value)}
        >
          {STATUS_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
        <select
          className="filter-select"
          value={state.filters.priority}
          onChange={(e) => handleFilterChange('priority', e.target.value)}
        >
          {PRIORITY_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
        <select
          className="filter-select"
          value={state.filters.sortBy}
          onChange={(e) => handleFilterChange('sortBy', e.target.value)}
        >
          <option value="createdAt">按创建时间</option>
          <option value="priority">按优先级</option>
          <option value="dueDate">按截止时间</option>
        </select>
        <select
          className="filter-select"
          value={state.filters.sortOrder}
          onChange={(e) => handleFilterChange('sortOrder', e.target.value)}
        >
          <option value="desc">降序</option>
          <option value="asc">升序</option>
        </select>
        <button className="btn btn-secondary" onClick={handleExport}>导出 CSV</button>
        <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>+ 新建任务</button>
      </div>

      {state.allTags.length > 0 && (
        <div className="tag-filter" style={{ marginBottom: 16 }}>
          <span style={{ fontSize: 14, color: '#666' }}>标签筛选：</span>
          {state.allTags.map(tag => (
            <span
              key={tag.name}
              className={`tag-chip ${state.filters.tags.includes(tag.name) ? 'active' : ''}`}
              onClick={() => handleTagToggle(tag.name)}
            >
              {tag.name} ({tag.count})
            </span>
          ))}
        </div>
      )}

      {state.selectedIds.length > 0 && (
        <div className="batch-actions">
          <span>已选择 {state.selectedIds.length} 个任务</span>
          <select
            className="filter-select"
            value={batchAction}
            onChange={(e) => setBatchAction(e.target.value)}
            style={{ padding: '8px 12px' }}
          >
            <option value="">批量操作...</option>
            <option value="completed">标为已完成</option>
            <option value="in-progress">标为进行中</option>
            <option value="cancelled">标为已取消</option>
            <option value="high">设为高优先级</option>
            <option value="medium">设为中优先级</option>
            <option value="low">设为低优先级</option>
            <option value="delete">删除</option>
          </select>
          {batchAction && (
            <button
              className="btn btn-sm btn-primary"
              onClick={() => {
                if (batchAction === 'delete') {
                  handleBatchAction('delete');
                } else if (['completed', 'in-progress', 'cancelled'].includes(batchAction)) {
                  handleBatchAction('status');
                } else {
                  handleBatchAction('priority');
                }
              }}
            >
              确认
            </button>
          )}
          <button
            className="btn btn-sm btn-secondary"
            onClick={() => dispatch({ type: ACTION_TYPES.CLEAR_SELECTION })}
          >
            取消
          </button>
        </div>
      )}

      {state.loading ? (
        <div className="loading">加载中...</div>
      ) : state.tasks.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📝</div>
          <p>暂无任务，点击「新建任务」开始添加</p>
        </div>
      ) : (
        <>
          {state.selectedIds.length === 0 && (
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: '#666' }}>
                <input
                  type="checkbox"
                  checked={state.tasks.length > 0 && state.selectedIds.length === state.tasks.length}
                  onChange={(e) => handleSelectAll(e.target.checked)}
                />
                全选当前页
              </label>
            </div>
          )}

          <div className="task-list">
            {state.tasks.map(task => (
              <div
                key={task.id}
                className={`task-item ${isOverdue(task) ? 'overdue' : ''} ${isDueToday(task) ? 'due-today' : ''}`}
                onClick={() => handleTaskClick(task.id)}
              >
                <input
                  type="checkbox"
                  className="task-checkbox"
                  checked={state.selectedIds.includes(task.id)}
                  onChange={(e) => handleSelectTask(task.id, e)}
                  onClick={(e) => e.stopPropagation()}
                />
                <div className="task-content">
                  <div className={`task-title ${task.status === 'completed' ? 'completed' : ''}`}>
                    {task.title}
                    <span className={`task-priority priority-${task.priority}`}>
                      {getPriorityLabel(task.priority)}
                    </span>
                    {isOverdue(task) && <span style={{ color: '#ef4444', fontSize: 12 }}>⚠️ 已逾期</span>}
                  </div>
                  <div className="task-meta">
                    <span className={`task-status status-${task.status}`}>
                      {getStatusLabel(task.status)}
                    </span>
                    {task.dueDate && (
                      <span className="task-meta-item">
                        📅 {formatDate(task.dueDate)}
                      </span>
                    )}
                    {task.subtasks?.length > 0 && (
                      <span className="task-meta-item">
                        ✅ {task.subtasks.filter(s => s.completed).length}/{task.subtasks.length}
                      </span>
                    )}
                    {task.comments?.length > 0 && (
                      <span className="task-meta-item">
                        💬 {task.comments.length}
                      </span>
                    )}
                  </div>
                  {task.tags?.length > 0 && (
                    <div className="task-tags">
                      {task.tags.map(tag => (
                        <span key={tag} className="task-tag">{tag}</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="pagination">
              <button
                className="page-btn"
                disabled={state.page === 1}
                onClick={() => handlePageChange(state.page - 1)}
              >
                上一页
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                <button
                  key={page}
                  className={`page-btn ${state.page === page ? 'active' : ''}`}
                  onClick={() => handlePageChange(page)}
                >
                  {page}
                </button>
              ))}
              <button
                className="page-btn"
                disabled={state.page === totalPages}
                onClick={() => handlePageChange(state.page + 1)}
              >
                下一页
              </button>
            </div>
          )}
        </>
      )}

      <CreateTaskModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSuccess={() => {
          fetchTasks();
          fetchOverview();
          fetchTags();
        }}
      />
    </div>
  );
};

const TaskList = () => (
  <ToastProvider>
    <TaskListContent />
  </ToastProvider>
);

export default TaskList;

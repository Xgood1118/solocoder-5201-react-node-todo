import { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { taskApi } from '../services/api';
import { ToastProvider, useToast } from '../components/Toast';
import TagInput from '../components/TagInput';

const STATUS_OPTIONS = [
  { value: 'pending', label: '待办' },
  { value: 'in-progress', label: '进行中' },
  { value: 'completed', label: '已完成' },
  { value: 'cancelled', label: '已取消' }
];

const PRIORITY_OPTIONS = [
  { value: 'high', label: '高' },
  { value: 'medium', label: '中' },
  { value: 'low', label: '低' }
];

const TIMELINE_LABELS = {
  create: '创建',
  status: '状态变更',
  follow: '关注',
  unfollow: '取消关注',
  subtask: '子任务',
  comment: '评论'
};

const formatDate = (dateStr) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const TaskDetailContent = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isFollowed, setIsFollowed] = useState(false);
  const [newSubtask, setNewSubtask] = useState('');
  const [newComment, setNewComment] = useState('');
  const [commentAuthor, setCommentAuthor] = useState('');
  const [editData, setEditData] = useState({
    title: '',
    description: '',
    status: '',
    priority: '',
    dueDate: '',
    tags: []
  });

  const fetchTask = useCallback(async () => {
    setLoading(true);
    try {
      const res = await taskApi.getTask(id);
      setTask(res.data);
      setEditData({
        title: res.data.title,
        description: res.data.description,
        status: res.data.status,
        priority: res.data.priority,
        dueDate: res.data.dueDate ? res.data.dueDate.slice(0, 16) : '',
        tags: res.data.tags || []
      });

      const followRes = await taskApi.isFollowed(id);
      setIsFollowed(followRes.data.followed);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    fetchTask();
  }, [fetchTask]);

  const handleSave = async () => {
    if (!editData.title.trim()) {
      showToast('标题不能为空', 'error');
      return;
    }
    try {
      await taskApi.updateTask(id, {
        ...editData,
        dueDate: editData.dueDate ? new Date(editData.dueDate).toISOString() : null
      });
      showToast('保存成功', 'success');
      fetchTask();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleFollow = async () => {
    try {
      if (isFollowed) {
        await taskApi.unfollowTask(id);
        setIsFollowed(false);
        showToast('已取消关注', 'success');
      } else {
        await taskApi.followTask(id);
        setIsFollowed(true);
        showToast('关注成功', 'success');
      }
      fetchTask();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (window.confirm('确定要删除这个任务吗？')) {
      try {
        await taskApi.deleteTask(id);
        showToast('删除成功', 'success');
        navigate('/');
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  };

  const handleAddSubtask = async (e) => {
    e.preventDefault();
    if (!newSubtask.trim()) return;
    try {
      await taskApi.addSubtask(id, newSubtask);
      setNewSubtask('');
      showToast('子任务添加成功', 'success');
      fetchTask();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleSubtask = async (subtaskId, completed) => {
    try {
      await taskApi.updateSubtask(id, subtaskId, completed);
      fetchTask();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteSubtask = async (subtaskId) => {
    try {
      await taskApi.deleteSubtask(id, subtaskId);
      showToast('子任务已删除', 'success');
      fetchTask();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || !commentAuthor.trim()) {
      showToast('请填写留言人和内容', 'error');
      return;
    }
    try {
      await taskApi.addComment(id, newComment, commentAuthor);
      setNewComment('');
      showToast('留言成功', 'success');
      fetchTask();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const completionRate = task && task.subtasks?.length > 0
    ? Math.round((task.subtasks.filter(s => s.completed).length / task.subtasks.length) * 100)
    : 0;

  if (loading) {
    return (
      <div className="container">
        <div className="loading">加载中...</div>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="container">
        <div className="empty-state">
          <div className="empty-state-icon">❓</div>
          <p>任务不存在</p>
          <Link to="/" className="btn btn-primary" style={{ marginTop: 16 }}>返回列表</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <Link to="/" className="back-btn">← 返回任务列表</Link>

      <div className="detail-page">
        <div className="detail-header">
          <div>
            <h1 className="detail-title">{task.title}</h1>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <span className={`task-status status-${task.status}`}>
                {STATUS_OPTIONS.find(s => s.value === task.status)?.label || task.status}
              </span>
              <span className={`task-priority priority-${task.priority}`}>
                {PRIORITY_OPTIONS.find(p => p.value === task.priority)?.label || task.priority}
              </span>
              <button
                className={`follow-btn ${isFollowed ? 'following' : ''}`}
                onClick={handleFollow}
              >
                {isFollowed ? '⭐ 已关注' : '☆ 关注'}
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <button className="btn btn-primary" onClick={handleSave}>保存修改</button>
            <button className="btn btn-danger" onClick={handleDelete}>删除</button>
          </div>
        </div>

        <div className="detail-content">
          <div className="detail-main">
            <div className="detail-section">
              <h3>基本信息</h3>
              <div className="form-group">
                <label className="form-label">标题</label>
                <input
                  type="text"
                  className="form-input"
                  value={editData.title}
                  onChange={(e) => setEditData({ ...editData, title: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">备注</label>
                <textarea
                  className="form-textarea"
                  value={editData.description}
                  onChange={(e) => setEditData({ ...editData, description: e.target.value })}
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">状态</label>
                  <select
                    className="form-select"
                    value={editData.status}
                    onChange={(e) => setEditData({ ...editData, status: e.target.value })}
                  >
                    {STATUS_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">优先级</label>
                  <select
                    className="form-select"
                    value={editData.priority}
                    onChange={(e) => setEditData({ ...editData, priority: e.target.value })}
                  >
                    {PRIORITY_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">截止时间</label>
                <input
                  type="datetime-local"
                  className="form-input"
                  value={editData.dueDate}
                  onChange={(e) => setEditData({ ...editData, dueDate: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">标签</label>
                <TagInput
                  value={editData.tags}
                  onChange={(tags) => setEditData({ ...editData, tags })}
                />
              </div>
            </div>

            <div className="detail-section">
              <h3>
                子任务
                {task.subtasks?.length > 0 && (
                  <span style={{ fontSize: 14, fontWeight: 'normal', color: '#666' }}>
                    {task.subtasks.filter(s => s.completed).length}/{task.subtasks.length}
                  </span>
                )}
              </h3>

              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${completionRate}%` }} />
              </div>
              <p style={{ fontSize: 12, color: '#666', marginTop: 8, marginBottom: 16 }}>
                完成进度：{completionRate}%
              </p>

              <form onSubmit={handleAddSubtask} style={{ marginBottom: 16, display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="添加子任务..."
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  style={{ flex: 1 }}
                />
                <button type="submit" className="btn btn-primary btn-sm">添加</button>
              </form>

              <div className="subtask-list">
                {task.subtasks?.length === 0 ? (
                  <p style={{ color: '#999', textAlign: 'center', padding: 20 }}>暂无子任务</p>
                ) : (
                  task.subtasks.map(subtask => (
                    <div key={subtask.id} className="subtask-item">
                      <input
                        type="checkbox"
                        checked={subtask.completed}
                        onChange={(e) => handleToggleSubtask(subtask.id, e.target.checked)}
                      />
                      <span className={`subtask-title ${subtask.completed ? 'completed' : ''}`}>
                        {subtask.title}
                      </span>
                      <button
                        type="button"
                        className="subtask-delete"
                        onClick={() => handleDeleteSubtask(subtask.id)}
                      >
                        ×
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="detail-section">
              <h3>留言评论 ({task.comments?.length || 0})</h3>
              <form onSubmit={handleAddComment} style={{ marginBottom: 20 }}>
                <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="你的名字"
                    value={commentAuthor}
                    onChange={(e) => setCommentAuthor(e.target.value)}
                    style={{ flex: 1 }}
                  />
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <textarea
                    className="form-textarea"
                    placeholder="写下你的留言..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    style={{ flex: 1, minHeight: 60 }}
                  />
                  <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-end' }}>发送</button>
                </div>
              </form>

              <div className="comment-list">
                {task.comments?.length === 0 ? (
                  <p style={{ color: '#999', textAlign: 'center', padding: 20 }}>暂无留言</p>
                ) : (
                  task.comments.map(comment => (
                    <div key={comment.id} className="comment-item">
                      <div className="comment-header">
                        <span className="comment-author">{comment.author}</span>
                        <span className="comment-time">{formatDate(comment.timestamp)}</span>
                      </div>
                      <div>{comment.content}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="detail-sidebar">
            <div className="detail-section">
              <div className="completion-rate">
                <div className="percent">{completionRate}%</div>
                <div className="label">完成进度</div>
              </div>
            </div>

            <div className="detail-section">
              <h3>任务信息</h3>
              <div className="info-item">
                <span className="info-label">创建时间</span>
                <span className="info-value">{formatDate(task.createdAt)}</span>
              </div>
              <div className="info-item">
                <span className="info-label">更新时间</span>
                <span className="info-value">{formatDate(task.updatedAt)}</span>
              </div>
              <div className="info-item">
                <span className="info-label">创建者</span>
                <span className="info-value">{task.createdBy}</span>
              </div>
              <div className="info-item">
                <span className="info-label">负责人</span>
                <span className="info-value">{task.responsible}</span>
              </div>
              {task.collaborators?.length > 0 && (
                <div className="info-item">
                  <span className="info-label">协作者</span>
                  <span className="info-value">{task.collaborators.join(', ')}</span>
                </div>
              )}
            </div>

            <div className="detail-section">
              <h3>活动时间线</h3>
              <div className="timeline">
                {task.timeline?.length === 0 ? (
                  <p style={{ color: '#999', fontSize: 13 }}>暂无活动记录</p>
                ) : (
                  [...task.timeline].reverse().map(item => (
                    <div key={item.id} className="timeline-item">
                      <div className="timeline-icon" />
                      <div>
                        <div className="timeline-content">
                          <strong>{TIMELINE_LABELS[item.type] || item.type}</strong>: {item.content}
                        </div>
                        <div className="timeline-time">{formatDate(item.timestamp)}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="detail-section">
              <h3>修改历史</h3>
              <div className="timeline">
                {task.history?.length === 0 ? (
                  <p style={{ color: '#999', fontSize: 13 }}>暂无修改记录</p>
                ) : (
                  [...task.history].reverse().map(item => (
                    <div key={item.id} className="timeline-item">
                      <div className="timeline-icon" />
                      <div>
                        <div className="timeline-content">
                          {item.action === 'create' && '创建任务'}
                          {item.action === 'status_change' && `状态变更: ${item.details.oldStatus} → ${item.details.newStatus}`}
                        </div>
                        <div className="timeline-time">{formatDate(item.timestamp)}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const TaskDetail = () => (
  <ToastProvider>
    <TaskDetailContent />
  </ToastProvider>
);

export default TaskDetail;

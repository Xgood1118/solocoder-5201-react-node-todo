import { useState } from 'react';
import { taskApi } from '../services/api';
import { useToast } from './Toast';
import TagInput from './TagInput';

const CreateTaskModal = ({ isOpen, onClose, onSuccess }) => {
  const { showToast } = useToast();
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    priority: 'medium',
    dueDate: '',
    tags: []
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      showToast('请输入任务标题', 'error');
      return;
    }

    setLoading(true);
    try {
      const res = await taskApi.createTask({
        ...formData,
        dueDate: formData.dueDate ? new Date(formData.dueDate).toISOString() : null
      });

      if (res.data.duplicate) {
        showToast('检测到 5 分钟内创建过类似任务，已返回已存在的任务', 'warning');
      } else {
        showToast('任务创建成功', 'success');
      }

      onSuccess?.(res.data);
      onClose();
      setFormData({
        title: '',
        description: '',
        priority: 'medium',
        dueDate: '',
        tags: []
      });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <form onSubmit={handleSubmit}>
          <div className="modal-header">
            <h2>新建任务</h2>
            <button type="button" className="modal-close" onClick={onClose}>×</button>
          </div>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">标题 <span style={{ color: '#ef4444' }}>*</span></label>
              <input
                type="text"
                className="form-input"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="请输入任务标题"
                autoFocus
              />
            </div>
            <div className="form-group">
              <label className="form-label">备注</label>
              <textarea
                className="form-textarea"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="请输入任务备注"
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">优先级</label>
                <select
                  className="form-select"
                  value={formData.priority}
                  onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                >
                  <option value="low">低</option>
                  <option value="medium">中</option>
                  <option value="high">高</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">截止时间</label>
                <input
                  type="datetime-local"
                  className="form-input"
                  value={formData.dueDate}
                  onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">标签</label>
              <TagInput
                value={formData.tags}
                onChange={(tags) => setFormData({ ...formData, tags })}
              />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>取消</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? '创建中...' : '创建任务'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateTaskModal;

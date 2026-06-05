export const initialState = {
  tasks: [],
  total: 0,
  page: 1,
  size: 20,
  loading: false,
  error: null,
  filters: {
    status: '',
    priority: '',
    search: '',
    filterType: '',
    tags: [],
    sortBy: 'createdAt',
    sortOrder: 'desc'
  },
  overview: { dueToday: 0, overdue: 0 },
  allTags: [],
  selectedIds: []
};

export const ACTION_TYPES = {
  SET_LOADING: 'SET_LOADING',
  SET_ERROR: 'SET_ERROR',
  SET_TASKS: 'SET_TASKS',
  SET_OVERVIEW: 'SET_OVERVIEW',
  SET_TAGS: 'SET_TAGS',
  SET_FILTERS: 'SET_FILTERS',
  SET_PAGE: 'SET_PAGE',
  ADD_TASK: 'ADD_TASK',
  UPDATE_TASK: 'UPDATE_TASK',
  DELETE_TASK: 'DELETE_TASK',
  TOGGLE_SELECT: 'TOGGLE_SELECT',
  SELECT_ALL: 'SELECT_ALL',
  CLEAR_SELECTION: 'CLEAR_SELECTION',
  BATCH_UPDATE: 'BATCH_UPDATE'
};

export const taskReducer = (state, action) => {
  switch (action.type) {
    case ACTION_TYPES.SET_LOADING:
      return { ...state, loading: action.payload };

    case ACTION_TYPES.SET_ERROR:
      return { ...state, error: action.payload };

    case ACTION_TYPES.SET_TASKS:
      return {
        ...state,
        tasks: action.payload.list,
        total: action.payload.total,
        page: action.payload.page,
        loading: false
      };

    case ACTION_TYPES.SET_OVERVIEW:
      return { ...state, overview: action.payload };

    case ACTION_TYPES.SET_TAGS:
      return { ...state, allTags: action.payload };

    case ACTION_TYPES.SET_FILTERS:
      return {
        ...state,
        filters: { ...state.filters, ...action.payload },
        page: 1,
        selectedIds: []
      };

    case ACTION_TYPES.SET_PAGE:
      return { ...state, page: action.payload };

    case ACTION_TYPES.ADD_TASK:
      return {
        ...state,
        tasks: [action.payload, ...state.tasks].slice(0, state.size)
      };

    case ACTION_TYPES.UPDATE_TASK:
      return {
        ...state,
        tasks: state.tasks.map(t =>
          t.id === action.payload.id ? action.payload : t
        )
      };

    case ACTION_TYPES.DELETE_TASK:
      return {
        ...state,
        tasks: state.tasks.filter(t => t.id !== action.payload),
        selectedIds: state.selectedIds.filter(id => id !== action.payload)
      };

    case ACTION_TYPES.TOGGLE_SELECT:
      return {
        ...state,
        selectedIds: state.selectedIds.includes(action.payload)
          ? state.selectedIds.filter(id => id !== action.payload)
          : [...state.selectedIds, action.payload]
      };

    case ACTION_TYPES.SELECT_ALL:
      return {
        ...state,
        selectedIds: action.payload
          ? state.tasks.map(t => t.id)
          : []
      };

    case ACTION_TYPES.CLEAR_SELECTION:
      return { ...state, selectedIds: [] };

    case ACTION_TYPES.BATCH_UPDATE: {
      const { success, action: batchAction } = action.payload;
      if (batchAction === 'delete') {
        return {
          ...state,
          tasks: state.tasks.filter(t => !success.includes(t.id)),
          selectedIds: []
        };
      }
      return { ...state, selectedIds: [] };
    }

    default:
      return state;
  }
};

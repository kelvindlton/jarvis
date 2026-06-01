import React, { createContext, useContext } from 'react';
import { usePersistedState } from '../hooks/usePersistedState';
import { INITIAL_TASKS } from '../components/Tasks';

const TasksContext = createContext(null);

export function TasksProvider({ children }) {
  const [tasks, setTasks] = usePersistedState('jarvis_tasks', INITIAL_TASKS);

  const addTask = (task) => {
    setTasks(prev => {
      const alreadyExists = prev.some(t => t.title === task.title);
      return alreadyExists ? prev : [task, ...prev];
    });
  };

  return (
    <TasksContext.Provider value={{ tasks, setTasks, addTask }}>
      {children}
    </TasksContext.Provider>
  );
}

export function useTasks() {
  const ctx = useContext(TasksContext);
  if (!ctx) throw new Error('useTasks must be used inside TasksProvider');
  return ctx;
}

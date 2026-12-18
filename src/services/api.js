import axios from 'axios';
import { auth } from '../firebase/config';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

const apiClient = axios.create({
  baseURL,
  timeout: 90000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(async (config) => {
  if (auth && auth.currentUser) {
    const token = await auth.currentUser.getIdToken();
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error?.response?.data?.error ||
      error?.message ||
      'An unexpected error occurred while contacting CareerAI backend.';
    const wrapped = new Error(message);
    wrapped.code = error?.response?.data?.code;
    wrapped.status = error?.response?.status;
    return Promise.reject(wrapped);
  }
);

export const careerApi = {
  checkHealth: async () => {
    const { data } = await apiClient.get('/health');
    return data;
  },

  sendChatMessage: async ({ chatId, message, persona, history }) => {
    const { data } = await apiClient.post('/chat', { chatId, message, persona, history });
    return data;
  },

  generateInterview: async ({ role, type, difficulty, focusAreas, count }) => {
    const { data } = await apiClient.post('/interviews/generate', {
      role,
      type,
      difficulty,
      focusAreas,
      count,
    });
    return data;
  },

  evaluateInterviewAnswer: async ({
    interviewId,
    questionId,
    question,
    answer,
    expectedKeyPoints,
    role,
    type,
    difficulty,
  }) => {
    const { data } = await apiClient.post('/interviews/evaluate', {
      interviewId,
      questionId,
      question,
      answer,
      expectedKeyPoints,
      role,
      type,
      difficulty,
    });
    return data;
  },

  generateAssessment: async ({ category, topic, difficulty, count }) => {
    const { data } = await apiClient.post('/assessments/generate', {
      category,
      topic,
      difficulty,
      count,
    });
    return data;
  },

  submitAssessment: async ({ assessmentId, userAnswers, timeSpentSeconds }) => {
    const { data } = await apiClient.post('/assessments/submit', {
      assessmentId,
      userAnswers,
      timeSpentSeconds,
    });
    return data;
  },

  parsePdfResume: async (base64Data) => {
    const { data } = await apiClient.post('/resumes/parse-pdf', { base64Data });
    return data;
  },

  analyzeResume: async ({ resumeText, targetRole, fileName, storagePath, downloadURL }) => {
    const { data } = await apiClient.post('/resumes/analyze', {
      resumeText,
      targetRole,
      fileName,
      storagePath,
      downloadURL,
    });
    return data;
  },

  enhanceResumeBullet: async ({ bulletText, targetRole, context }) => {
    const { data } = await apiClient.post('/resumes/enhance-bullet', {
      bulletText,
      targetRole,
      context,
    });
    return data;
  },

  generateRoadmap: async ({ targetRole, currentLevel, timelineWeeks, currentSkills, focusGoal }) => {
    const { data } = await apiClient.post('/roadmaps/generate', {
      targetRole,
      currentLevel,
      timelineWeeks,
      currentSkills,
      focusGoal,
    });
    return data;
  },

  explainConcept: async ({ topic, level, language }) => {
    const { data } = await apiClient.post('/explain', { topic, level, language });
    return data;
  },

  getCareerRecommendations: async () => {
    const { data } = await apiClient.post('/recommendations', {});
    return data;
  },
};

export default apiClient;

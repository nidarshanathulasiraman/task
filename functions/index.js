const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { onRequest } = require('firebase-functions/v2/https');
const pdfParse = require('pdf-parse');

const geminiService = require('./services/geminiService');

if (!getApps().length) {
  initializeApp();
}

const db = getFirestore();

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: '12mb' }));

// Health check endpoint
app.get('/health', (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  const geminiConfigured = Boolean(apiKey && apiKey.trim() && apiKey !== 'YOUR_GEMINI_API_KEY_HERE');
  res.json({
    ok: true,
    service: 'CareerAI Cloud Functions API',
    geminiConfigured,
    model: geminiService.DEFAULT_MODEL,
    timestamp: new Date().toISOString(),
  });
});

// Firebase Auth verification middleware
async function authenticateUser(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing or invalid Authorization header.' });
    }
    const idToken = authHeader.slice(7).trim();
    if (!idToken) {
      return res.status(401).json({ error: 'Empty authentication token.' });
    }
    const decoded = await getAuth().verifyIdToken(idToken);
    req.user = decoded;
    return next();
  } catch (error) {
    console.error('Auth verification error:', error.message);
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired session.' });
  }
}

function handleError(res, error, fallbackMessage) {
  console.error(fallbackMessage, error);
  const status =
    error.statusCode || error.status || (error.code === 'GEMINI_NOT_CONFIGURED' ? 503 : 500);
  return res.status(status).json({
    error: error.message || fallbackMessage,
    code: error.code || 'INTERNAL_ERROR',
  });
}

async function getUserProfile(uid) {
  const snap = await db.collection('users').doc(uid).get();
  return snap.exists ? snap.data() : {};
}

// 1. AI Career Chatbot
app.post('/chat', authenticateUser, async (req, res) => {
  try {
    const uid = req.user.uid;
    const { chatId, message, persona = 'mentor', history = [] } = req.body || {};

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Message text is required.' });
    }

    const userProfile = await getUserProfile(uid);
    const trimmedMessage = message.trim();

    let resolvedHistory = Array.isArray(history) ? history : [];
    const chatsRef = db.collection('users').doc(uid).collection('chats');

    if (chatId && resolvedHistory.length === 0) {
      const msgSnap = await chatsRef
        .doc(chatId)
        .collection('messages')
        .orderBy('createdAt', 'asc')
        .limit(20)
        .get();
      resolvedHistory = msgSnap.docs.map((d) => d.data());
    }

    const { reply } = await geminiService.chatWithMentor({
      message: trimmedMessage,
      persona,
      history: resolvedHistory,
      userProfile,
    });

    let activeChatId = chatId;
    let chatTitle = trimmedMessage.slice(0, 60) + (trimmedMessage.length > 60 ? '...' : '');

    if (!activeChatId) {
      const newChatRef = chatsRef.doc();
      activeChatId = newChatRef.id;
      await newChatRef.set({
        title: chatTitle,
        persona,
        lastMessage: reply.slice(0, 140),
        messageCount: 2,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else {
      const existingChat = await chatsRef.doc(activeChatId).get();
      if (existingChat.exists) {
        chatTitle = existingChat.data().title || chatTitle;
        await chatsRef.doc(activeChatId).update({
          persona,
          lastMessage: reply.slice(0, 140),
          messageCount: FieldValue.increment(2),
          updatedAt: FieldValue.serverTimestamp(),
        });
      } else {
        await chatsRef.doc(activeChatId).set({
          title: chatTitle,
          persona,
          lastMessage: reply.slice(0, 140),
          messageCount: 2,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    }

    const messagesRef = chatsRef.doc(activeChatId).collection('messages');
    const batch = db.batch();
    const userMsgRef = messagesRef.doc();
    const assistantMsgRef = messagesRef.doc();

    batch.set(userMsgRef, {
      role: 'user',
      content: trimmedMessage,
      persona,
      createdAt: Timestamp.now(),
    });
    batch.set(assistantMsgRef, {
      role: 'assistant',
      content: reply,
      persona,
      createdAt: Timestamp.fromMillis(Date.now() + 10),
    });
    await batch.commit();

    return res.json({
      chatId: activeChatId,
      title: chatTitle,
      persona,
      reply,
    });
  } catch (error) {
    return handleError(res, error, 'Failed to process chat message.');
  }
});

// 2. Interview Question Generation
app.post('/interviews/generate', authenticateUser, async (req, res) => {
  try {
    const uid = req.user.uid;
    const {
      role = 'Full Stack Developer',
      type = 'Technical',
      difficulty = 'Intermediate',
      focusAreas = '',
      count = 5,
    } = req.body || {};

    const generated = await geminiService.generateInterviewQuestions({
      role,
      type,
      difficulty,
      focusAreas,
      count,
    });

    const interviewRef = db.collection('users').doc(uid).collection('interviews').doc();
    const interviewDoc = {
      role,
      type,
      difficulty,
      focusAreas,
      title: generated.interviewTitle,
      tips: generated.tips,
      questions: generated.questions,
      answers: [],
      overallScore: 0,
      status: 'in_progress',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    await interviewRef.set(interviewDoc);

    return res.json({
      interviewId: interviewRef.id,
      ...interviewDoc,
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    return handleError(res, error, 'Failed to generate interview questions.');
  }
});

// 3. Interview Answer Evaluation
app.post('/interviews/evaluate', authenticateUser, async (req, res) => {
  try {
    const uid = req.user.uid;
    const { interviewId, questionId, question, answer, expectedKeyPoints = [], role, type, difficulty } =
      req.body || {};

    if (!question || !answer || !answer.trim()) {
      return res.status(400).json({ error: 'Question and answer are required.' });
    }

    const evaluation = await geminiService.evaluateInterviewAnswer({
      role: role || 'Software Engineer',
      type: type || 'Technical',
      difficulty: difficulty || 'Intermediate',
      question,
      answer: answer.trim(),
      expectedKeyPoints,
    });

    let updatedOverallScore = evaluation.overallScore;
    let status = 'in_progress';

    if (interviewId) {
      const interviewRef = db.collection('users').doc(uid).collection('interviews').doc(interviewId);
      const snap = await interviewRef.get();
      if (snap.exists) {
        const data = snap.data();
        const existingAnswers = Array.isArray(data.answers) ? data.answers : [];
        const filtered = existingAnswers.filter((a) => a.questionId !== questionId);
        const updatedAnswers = [
          ...filtered,
          {
            questionId,
            question,
            answer: answer.trim(),
            evaluation,
            evaluatedAt: new Date().toISOString(),
          },
        ];

        const totalScore = updatedAnswers.reduce((sum, a) => sum + (a.evaluation?.overallScore || 0), 0);
        updatedOverallScore = Math.round(totalScore / updatedAnswers.length);
        const totalQuestions = Array.isArray(data.questions) ? data.questions.length : 1;
        status = updatedAnswers.length >= totalQuestions ? 'completed' : 'in_progress';

        await interviewRef.update({
          answers: updatedAnswers,
          overallScore: updatedOverallScore,
          status,
          updatedAt: FieldValue.serverTimestamp(),
        });

        if (status === 'completed' && data.status !== 'completed') {
          await db
            .collection('users')
            .doc(uid)
            .set(
              {
                stats: {
                  interviewsCompleted: FieldValue.increment(1),
                },
                updatedAt: FieldValue.serverTimestamp(),
              },
              { merge: true }
            );
        }
      }
    }

    return res.json({
      evaluation,
      overallScore: updatedOverallScore,
      status,
    });
  } catch (error) {
    return handleError(res, error, 'Failed to evaluate interview answer.');
  }
});

// 4. Aptitude & Technical Assessment Generation
app.post('/assessments/generate', authenticateUser, async (req, res) => {
  try {
    const uid = req.user.uid;
    const {
      category = 'Technical',
      topic = 'Data Structures & Algorithms',
      difficulty = 'Intermediate',
      count = 8,
    } = req.body || {};

    const generated = await geminiService.generateAssessment({
      category,
      topic,
      difficulty,
      count,
    });

    const assessmentRef = db.collection('users').doc(uid).collection('assessments').doc();
    const assessmentDoc = {
      title: generated.title,
      category,
      topic,
      difficulty,
      recommendedMinutes: generated.recommendedMinutes,
      totalQuestions: generated.questions.length,
      questions: generated.questions,
      userAnswers: {},
      score: 0,
      accuracy: 0,
      timeSpentSeconds: 0,
      status: 'in_progress',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    await assessmentRef.set(assessmentDoc);

    return res.json({
      assessmentId: assessmentRef.id,
      ...assessmentDoc,
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    return handleError(res, error, 'Failed to generate assessment.');
  }
});

// 5. Submit Assessment & Grade
app.post('/assessments/submit', authenticateUser, async (req, res) => {
  try {
    const uid = req.user.uid;
    const { assessmentId, userAnswers = {}, timeSpentSeconds = 0 } = req.body || {};

    if (!assessmentId) {
      return res.status(400).json({ error: 'assessmentId is required.' });
    }

    const ref = db.collection('users').doc(uid).collection('assessments').doc(assessmentId);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Assessment not found.' });
    }

    const data = snap.data();
    const questions = Array.isArray(data.questions) ? data.questions : [];
    let correctCount = 0;

    questions.forEach((q) => {
      const selected = userAnswers[q.id];
      if (Number(selected) === Number(q.correctIndex)) {
        correctCount += 1;
      }
    });

    const totalQuestions = questions.length || 1;
    const accuracy = Math.round((correctCount / totalQuestions) * 100);

    await ref.update({
      userAnswers,
      score: correctCount,
      accuracy,
      timeSpentSeconds: Number(timeSpentSeconds) || 0,
      status: 'completed',
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (data.status !== 'completed') {
      await db
        .collection('users')
        .doc(uid)
        .set(
          {
            stats: {
              assessmentsCompleted: FieldValue.increment(1),
            },
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
    }

    return res.json({
      assessmentId,
      score: correctCount,
      totalQuestions,
      accuracy,
      timeSpentSeconds,
      questions,
      userAnswers,
    });
  } catch (error) {
    return handleError(res, error, 'Failed to submit assessment.');
  }
});

// 6. Parse PDF Resume to Text
app.post('/resumes/parse-pdf', authenticateUser, async (req, res) => {
  try {
    const { base64Data } = req.body || {};
    if (!base64Data || typeof base64Data !== 'string') {
      return res.status(400).json({ error: 'base64Data is required.' });
    }
    const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    const buffer = Buffer.from(cleanBase64, 'base64');
    const parsed = await pdfParse(buffer);
    return res.json({
      text: (parsed.text || '').trim(),
      pages: parsed.numpages || 1,
    });
  } catch (error) {
    return handleError(res, error, 'Failed to extract text from PDF.');
  }
});

// 7. Resume Analysis
app.post('/resumes/analyze', authenticateUser, async (req, res) => {
  try {
    const uid = req.user.uid;
    const {
      resumeText,
      targetRole = 'Software Engineer',
      fileName = 'Pasted Resume',
      storagePath = '',
      downloadURL = '',
    } = req.body || {};

    if (!resumeText || typeof resumeText !== 'string' || resumeText.trim().length < 30) {
      return res.status(400).json({ error: 'Please provide at least 30 characters of resume text.' });
    }

    const analysis = await geminiService.analyzeResume({
      resumeText: resumeText.trim(),
      targetRole,
    });

    const resumeRef = db.collection('users').doc(uid).collection('resumes').doc();
    const resumeDoc = {
      fileName,
      storagePath,
      downloadURL,
      targetRole,
      rawText: resumeText.trim().slice(0, 50000),
      analysis,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    await resumeRef.set(resumeDoc);
    await db
      .collection('users')
      .doc(uid)
      .set(
        {
          stats: {
            resumesAnalyzed: FieldValue.increment(1),
          },
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

    return res.json({
      resumeId: resumeRef.id,
      fileName,
      targetRole,
      analysis,
    });
  } catch (error) {
    return handleError(res, error, 'Failed to analyze resume.');
  }
});

// 8. Resume Bullet Enhancer
app.post('/resumes/enhance-bullet', authenticateUser, async (req, res) => {
  try {
    const { bulletText, targetRole = 'Software Engineer', context = '' } = req.body || {};
    if (!bulletText || !bulletText.trim()) {
      return res.status(400).json({ error: 'bulletText is required.' });
    }
    const result = await geminiService.enhanceResumeBullet({
      bulletText: bulletText.trim(),
      targetRole,
      context,
    });
    return res.json(result);
  } catch (error) {
    return handleError(res, error, 'Failed to enhance resume bullet.');
  }
});

// 9. Career Roadmap Generation
app.post('/roadmaps/generate', authenticateUser, async (req, res) => {
  try {
    const uid = req.user.uid;
    const {
      targetRole = 'Full Stack Engineer',
      currentLevel = 'Fresh Graduate',
      timelineWeeks = 12,
      currentSkills = [],
      focusGoal = 'Job Readiness',
    } = req.body || {};

    const generated = await geminiService.generateCareerRoadmap({
      targetRole,
      currentLevel,
      timelineWeeks,
      currentSkills,
      focusGoal,
    });

    const roadmapRef = db.collection('users').doc(uid).collection('roadmaps').doc();
    const roadmapDoc = {
      targetRole,
      currentLevel,
      timelineWeeks: Number(timelineWeeks) || 12,
      focusGoal,
      title: generated.title,
      summary: generated.summary,
      estimatedWeeklyHours: generated.estimatedWeeklyHours,
      coreCompetencies: generated.coreCompetencies,
      phases: generated.phases,
      progress: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    await roadmapRef.set(roadmapDoc);

    return res.json({
      roadmapId: roadmapRef.id,
      ...roadmapDoc,
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    return handleError(res, error, 'Failed to generate career roadmap.');
  }
});

// 10. Technical Concept Explainer
app.post('/explain', authenticateUser, async (req, res) => {
  try {
    const { topic, level = 'Intermediate', language = 'JavaScript' } = req.body || {};
    if (!topic || !topic.trim()) {
      return res.status(400).json({ error: 'Topic is required.' });
    }
    const explanation = await geminiService.explainTechnicalConcept({
      topic: topic.trim(),
      level,
      language,
    });
    return res.json(explanation);
  } catch (error) {
    return handleError(res, error, 'Failed to explain technical concept.');
  }
});

// 11. Personalized Career Recommendations
app.post('/recommendations', authenticateUser, async (req, res) => {
  try {
    const uid = req.user.uid;
    const userProfile = await getUserProfile(uid);

    const [interviewsSnap, assessmentsSnap, resumesSnap] = await Promise.all([
      db.collection('users').doc(uid).collection('interviews').orderBy('createdAt', 'desc').limit(5).get(),
      db.collection('users').doc(uid).collection('assessments').orderBy('createdAt', 'desc').limit(5).get(),
      db.collection('users').doc(uid).collection('resumes').orderBy('createdAt', 'desc').limit(3).get(),
    ]);

    const recentPerformance = {
      interviews: interviewsSnap.docs.map((d) => ({
        role: d.data().role,
        type: d.data().type,
        overallScore: d.data().overallScore,
        status: d.data().status,
      })),
      assessments: assessmentsSnap.docs.map((d) => ({
        category: d.data().category,
        topic: d.data().topic,
        accuracy: d.data().accuracy,
        status: d.data().status,
      })),
      resumes: resumesSnap.docs.map((d) => ({
        targetRole: d.data().targetRole,
        atsScore: d.data().analysis?.atsScore,
        missingKeywords: d.data().analysis?.missingKeywords?.slice(0, 6),
      })),
    };

    const recommendations = await geminiService.generatePersonalizedRecommendations({
      userProfile,
      recentPerformance,
    });

    const recRef = db.collection('users').doc(uid).collection('recommendations').doc('latest');
    await recRef.set({
      targetRole: userProfile.targetRole || 'Software Engineer',
      ...recommendations,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return res.json(recommendations);
  } catch (error) {
    return handleError(res, error, 'Failed to generate career recommendations.');
  }
});

exports.api = onRequest(
  {
    cors: true,
    timeoutSeconds: 120,
    memory: '512MiB',
  },
  app
);

// Export Express app for local unit/smoke testing
exports.app = app;

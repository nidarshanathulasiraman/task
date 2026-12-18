const { GoogleGenAI } = require('@google/genai');

const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

function normalizeModelId(rawModel) {
  const cleaned = String(rawModel || '').trim().replace(/^['"]|['"]$/g, '');
  if (!cleaned) return FALLBACK_MODEL;
  // Strip any leading "models/" prefix(es) so generateContent receives a bare model ID
  const stripped = cleaned.replace(/^(models\/)+/i, '').trim();
  return stripped || FALLBACK_MODEL;
}

const DEFAULT_MODEL = normalizeModelId(process.env.GEMINI_MODEL || FALLBACK_MODEL);

function getClient() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key to functions/.env.'
    );
    err.statusCode = 503;
    err.code = 'GEMINI_NOT_CONFIGURED';
    throw err;
  }
  return new GoogleGenAI({ apiKey });
}

function extractJson(text) {
  if (!text || typeof text !== 'string') {
    throw new Error('Empty response received from Gemini.');
  }
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fencedMatch && fencedMatch[1]) {
      return JSON.parse(fencedMatch[1].trim());
    }
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Failed to parse structured JSON from Gemini response.');
  }
}

async function generateText({ systemInstruction, contents, temperature = 0.7 }) {
  const ai = getClient();
  const response = await ai.models.generateContent({
    model: DEFAULT_MODEL,
    contents,
    config: {
      systemInstruction,
      temperature,
    },
  });
  return response.text || '';
}

async function generateJson({ systemInstruction, prompt, temperature = 0.4 }) {
  const ai = getClient();
  const response = await ai.models.generateContent({
    model: DEFAULT_MODEL,
    contents: prompt,
    config: {
      systemInstruction,
      temperature,
      responseMimeType: 'application/json',
    },
  });
  return extractJson(response.text);
}

const PERSONA_PROMPTS = {
  mentor: `You are CareerAI Mentor, a warm, insightful, and strategic personal career mentor. Help students, fresh graduates, and professionals navigate career decisions, skill development, networking, job search strategies, and long-term growth. Give actionable, structured, encouraging advice.`,
  interview_coach: `You are CareerAI Interview Coach, an experienced technical & behavioral hiring bar-raiser. Help users structure answers using STAR (Situation, Task, Action, Result), sharpen technical explanations, handle tricky HR questions, and build interview confidence with concrete examples.`,
  tech_assistant: `You are CareerAI Technical Assistant, a senior staff engineer and computer science educator. Explain algorithms, data structures, system design, frontend/backend architecture, databases, cloud concepts, and debugging clearly with clean code examples, complexity analysis, and practical trade-offs.`,
  career_advisor: `You are CareerAI Career Guidance Advisor, an expert labor-market strategist. Analyze user backgrounds, suggest high-fit career tracks, highlight emerging industry skills, compare roles, and outline realistic transition plans.`,
};

async function chatWithMentor({ message, persona = 'mentor', history = [], userProfile = {} }) {
  const personaPrompt = PERSONA_PROMPTS[persona] || PERSONA_PROMPTS.mentor;
  const profileSnippet = [
    userProfile.displayName ? `Name: ${userProfile.displayName}` : null,
    userProfile.targetRole ? `Target Role: ${userProfile.targetRole}` : null,
    userProfile.experienceLevel ? `Experience Level: ${userProfile.experienceLevel}` : null,
    Array.isArray(userProfile.skills) && userProfile.skills.length
      ? `Current Skills: ${userProfile.skills.join(', ')}`
      : null,
    userProfile.careerGoal ? `Career Goal: ${userProfile.careerGoal}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const systemInstruction = `${personaPrompt}

${profileSnippet ? `User Context:\n${profileSnippet}\n` : ''}
Formatting Guidelines:
- Use clear markdown headings, concise bullet points, and numbered steps when helpful.
- Include code blocks with language tags for technical topics.
- Tailor depth and tone to the user's experience level.
- End with a helpful follow-up question or suggested next step when appropriate.`;

  const contents = [];
  for (const item of history.slice(-16)) {
    if (!item || typeof item.content !== 'string' || !item.content.trim()) continue;
    contents.push({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: item.content.trim() }],
    });
  }
  contents.push({
    role: 'user',
    parts: [{ text: String(message).trim() }],
  });

  const reply = await generateText({
    systemInstruction,
    contents,
    temperature: 0.7,
  });

  if (!reply || !reply.trim()) {
    throw new Error('Gemini returned an empty chatbot response.');
  }

  return { reply };
}

async function generateInterviewQuestions({
  role,
  type = 'Technical',
  difficulty = 'Intermediate',
  focusAreas = '',
  count = 5,
}) {
  const safeCount = Math.min(Math.max(Number(count) || 5, 3), 10);
  const systemInstruction = `You are an expert technical & HR interviewer designing realistic mock interviews. Return strictly valid JSON.`;
  const prompt = `Generate ${safeCount} high-quality ${difficulty} ${type} interview questions for a "${role}" candidate.
${focusAreas ? `Focus areas requested: ${focusAreas}` : ''}

Return a JSON object with this exact schema:
{
  "interviewTitle": "string",
  "tips": ["string", "string"],
  "questions": [
    {
      "id": "q1",
      "question": "string",
      "category": "string",
      "difficulty": "${difficulty}",
      "expectedKeyPoints": ["string", "string", "string"],
      "hint": "string"
    }
  ]
}`;

  const data = await generateJson({ systemInstruction, prompt, temperature: 0.6 });
  if (!Array.isArray(data.questions)) {
    throw new Error('Gemini did not return valid interview questions.');
  }
  return {
    interviewTitle: data.interviewTitle || `${role} — ${type} Mock Interview`,
    tips: Array.isArray(data.tips) ? data.tips : [],
    questions: data.questions.map((q, idx) => ({
      id: q.id || `q${idx + 1}`,
      question: q.question,
      category: q.category || type,
      difficulty: q.difficulty || difficulty,
      expectedKeyPoints: Array.isArray(q.expectedKeyPoints) ? q.expectedKeyPoints : [],
      hint: q.hint || '',
    })),
  };
}

async function evaluateInterviewAnswer({
  role,
  type = 'Technical',
  difficulty = 'Intermediate',
  question,
  answer,
  expectedKeyPoints = [],
}) {
  const systemInstruction = `You are a fair, constructive senior interviewer evaluating a candidate's response. Return strictly valid JSON.`;
  const prompt = `Evaluate this interview answer.
Target Role: ${role}
Interview Type: ${type}
Difficulty: ${difficulty}
Question: ${question}
${expectedKeyPoints.length ? `Expected Key Points: ${expectedKeyPoints.join('; ')}` : ''}
Candidate's Answer: ${answer}

Return a JSON object with this exact schema:
{
  "overallScore": 0-100 integer,
  "metrics": {
    "technicalAccuracy": 0-100 integer,
    "communicationClarity": 0-100 integer,
    "depthAndExamples": 0-100 integer,
    "structure": 0-100 integer
  },
  "verdict": "Strong Hire" | "Good" | "Needs Improvement" | "Weak",
  "strengths": ["string"],
  "improvements": ["string"],
  "idealAnswer": "string (concise, high-scoring model answer)",
  "followUpQuestion": "string"
}`;

  const data = await generateJson({ systemInstruction, prompt, temperature: 0.3 });
  return {
    overallScore: Math.min(100, Math.max(0, Math.round(Number(data.overallScore) || 0))),
    metrics: {
      technicalAccuracy: Math.min(100, Math.max(0, Math.round(Number(data.metrics?.technicalAccuracy) || 0))),
      communicationClarity: Math.min(100, Math.max(0, Math.round(Number(data.metrics?.communicationClarity) || 0))),
      depthAndExamples: Math.min(100, Math.max(0, Math.round(Number(data.metrics?.depthAndExamples) || 0))),
      structure: Math.min(100, Math.max(0, Math.round(Number(data.metrics?.structure) || 0))),
    },
    verdict: data.verdict || 'Good',
    strengths: Array.isArray(data.strengths) ? data.strengths : [],
    improvements: Array.isArray(data.improvements) ? data.improvements : [],
    idealAnswer: data.idealAnswer || '',
    followUpQuestion: data.followUpQuestion || '',
  };
}

async function generateAssessment({
  category = 'Technical',
  topic = 'Data Structures & Algorithms',
  difficulty = 'Intermediate',
  count = 8,
}) {
  const safeCount = Math.min(Math.max(Number(count) || 8, 5), 15);
  const systemInstruction = `You are an assessment designer creating accurate, unambiguous multiple-choice aptitude and technical placement questions. Return strictly valid JSON.`;
  const prompt = `Create ${safeCount} multiple-choice questions.
Category: ${category}
Specific Topic: ${topic}
Difficulty: ${difficulty}

Rules:
- Each question must have exactly 4 distinct options.
- "correctIndex" must be 0, 1, 2, or 3 corresponding to the single undeniably correct option.
- Provide a clear step-by-step "explanation".

Return strictly valid JSON:
{
  "title": "string",
  "recommendedMinutes": integer,
  "questions": [
    {
      "id": "a1",
      "question": "string",
      "options": ["string", "string", "string", "string"],
      "correctIndex": 0,
      "topic": "string",
      "explanation": "string"
    }
  ]
}`;

  const data = await generateJson({ systemInstruction, prompt, temperature: 0.4 });
  if (!Array.isArray(data.questions)) {
    throw new Error('Gemini did not return valid assessment questions.');
  }
  return {
    title: data.title || `${category}: ${topic}`,
    recommendedMinutes: Number(data.recommendedMinutes) || safeCount * 2,
    questions: data.questions.map((q, idx) => ({
      id: q.id || `a${idx + 1}`,
      question: q.question,
      options: Array.isArray(q.options) ? q.options.slice(0, 4) : [],
      correctIndex: Number.isInteger(q.correctIndex) ? q.correctIndex : 0,
      topic: q.topic || topic,
      explanation: q.explanation || '',
    })),
  };
}

async function analyzeResume({ resumeText, targetRole = 'Software Engineer' }) {
  const systemInstruction = `You are an ATS (Applicant Tracking System) expert and senior technical recruiter. Analyze resumes rigorously and provide concrete, actionable improvements. Return strictly valid JSON.`;
  const prompt = `Analyze the following resume for the target role: "${targetRole}".

Resume Content:
"""
${resumeText.slice(0, 24000)}
"""

Return strictly valid JSON with this exact schema:
{
  "atsScore": 0-100 integer,
  "overallSummary": "string (2-3 sentences)",
  "sectionScores": {
    "impactAndMetrics": 0-100 integer,
    "keywordAlignment": 0-100 integer,
    "clarityAndFormatting": 0-100 integer,
    "technicalDepth": 0-100 integer,
    "experienceRelevance": 0-100 integer
  },
  "strengths": ["string"],
  "weaknesses": ["string"],
  "missingKeywords": ["string"],
  "bulletImprovements": [
    {
      "original": "string",
      "improved": "string",
      "reason": "string"
    }
  ],
  "recommendedRoles": ["string"],
  "nextSteps": ["string"]
}`;

  const data = await generateJson({ systemInstruction, prompt, temperature: 0.3 });
  return {
    atsScore: Math.min(100, Math.max(0, Math.round(Number(data.atsScore) || 0))),
    overallSummary: data.overallSummary || '',
    sectionScores: {
      impactAndMetrics: Math.min(100, Math.max(0, Math.round(Number(data.sectionScores?.impactAndMetrics) || 0))),
      keywordAlignment: Math.min(100, Math.max(0, Math.round(Number(data.sectionScores?.keywordAlignment) || 0))),
      clarityAndFormatting: Math.min(100, Math.max(0, Math.round(Number(data.sectionScores?.clarityAndFormatting) || 0))),
      technicalDepth: Math.min(100, Math.max(0, Math.round(Number(data.sectionScores?.technicalDepth) || 0))),
      experienceRelevance: Math.min(100, Math.max(0, Math.round(Number(data.sectionScores?.experienceRelevance) || 0))),
    },
    strengths: Array.isArray(data.strengths) ? data.strengths : [],
    weaknesses: Array.isArray(data.weaknesses) ? data.weaknesses : [],
    missingKeywords: Array.isArray(data.missingKeywords) ? data.missingKeywords : [],
    bulletImprovements: Array.isArray(data.bulletImprovements) ? data.bulletImprovements : [],
    recommendedRoles: Array.isArray(data.recommendedRoles) ? data.recommendedRoles : [],
    nextSteps: Array.isArray(data.nextSteps) ? data.nextSteps : [],
  };
}

async function enhanceResumeBullet({ bulletText, targetRole = 'Software Engineer', context = '' }) {
  const systemInstruction = `You are an expert executive resume writer. Rewrite resume content using strong action verbs, clear ownership, and quantified impact without inventing fake numbers (use realistic placeholders like [X%] if metrics are missing). Return strictly valid JSON.`;
  const prompt = `Rewrite and improve this resume bullet or summary for a "${targetRole}" role.
${context ? `Context: ${context}` : ''}
Original Text: "${bulletText}"

Return JSON:
{
  "improvedOptions": ["string", "string", "string"],
  "explanation": "string"
}`;
  return generateJson({ systemInstruction, prompt, temperature: 0.5 });
}

async function generateCareerRoadmap({
  targetRole,
  currentLevel = 'Fresh Graduate',
  timelineWeeks = 12,
  currentSkills = [],
  focusGoal = 'Job Readiness',
}) {
  const systemInstruction = `You are a Principal Career Strategist & Engineering Manager designing structured, practical learning and career roadmaps. Return strictly valid JSON.`;
  const prompt = `Create a personalized ${timelineWeeks}-week career roadmap for becoming a "${targetRole}".
Current Level: ${currentLevel}
Current Skills: ${Array.isArray(currentSkills) && currentSkills.length ? currentSkills.join(', ') : 'Foundational'}
Primary Goal: ${focusGoal}

Design 4 progressive phases with concrete milestones, portfolio projects, and interview prep.
Return strictly valid JSON:
{
  "title": "string",
  "summary": "string",
  "estimatedWeeklyHours": integer,
  "coreCompetencies": ["string"],
  "phases": [
    {
      "id": "phase-1",
      "phaseNumber": 1,
      "title": "string",
      "duration": "Weeks 1-3",
      "description": "string",
      "skills": ["string"],
      "projectIdea": "string",
      "milestones": [
        {
          "id": "p1-m1",
          "title": "string",
          "description": "string",
          "resourceType": "Course" | "Project" | "Practice" | "Reading",
          "completed": false
        }
      ]
    }
  ]
}`;

  const data = await generateJson({ systemInstruction, prompt, temperature: 0.5 });
  if (!Array.isArray(data.phases)) {
    throw new Error('Gemini did not return valid roadmap phases.');
  }
  return {
    title: data.title || `${targetRole} Career Roadmap`,
    summary: data.summary || '',
    estimatedWeeklyHours: Number(data.estimatedWeeklyHours) || 10,
    coreCompetencies: Array.isArray(data.coreCompetencies) ? data.coreCompetencies : [],
    phases: data.phases.map((phase, pIdx) => ({
      id: phase.id || `phase-${pIdx + 1}`,
      phaseNumber: phase.phaseNumber || pIdx + 1,
      title: phase.title,
      duration: phase.duration || '',
      description: phase.description || '',
      skills: Array.isArray(phase.skills) ? phase.skills : [],
      projectIdea: phase.projectIdea || '',
      milestones: Array.isArray(phase.milestones)
        ? phase.milestones.map((m, mIdx) => ({
            id: m.id || `p${pIdx + 1}-m${mIdx + 1}`,
            title: m.title,
            description: m.description || '',
            resourceType: m.resourceType || 'Practice',
            completed: false,
          }))
        : [],
    })),
  };
}

async function explainTechnicalConcept({ topic, level = 'Intermediate', language = 'JavaScript' }) {
  const systemInstruction = `You are a Staff Engineer and Computer Science mentor. Explain technical topics clearly for interview preparation. Return strictly valid JSON.`;
  const prompt = `Explain the technical concept "${topic}" at a ${level} level (code examples in ${language} when applicable).
Return strictly valid JSON:
{
  "topic": "${topic}",
  "tldr": "string (2 sentences)",
  "deepDive": "string (clear markdown explanation)",
  "realWorldAnalogy": "string",
  "codeExample": "string (clean code without markdown fences)",
  "complexity": {
    "time": "string",
    "space": "string"
  },
  "commonPitfalls": ["string"],
  "interviewQuestions": [
    {
      "question": "string",
      "shortAnswer": "string"
    }
  ]
}`;
  return generateJson({ systemInstruction, prompt, temperature: 0.4 });
}

async function generatePersonalizedRecommendations({ userProfile, recentPerformance }) {
  const systemInstruction = `You are CareerAI's personalized career intelligence engine. Based on the user's profile and performance metrics, produce high-signal, tailored career recommendations. Return strictly valid JSON.`;
  const prompt = `Analyze this user's profile and recent preparation performance:

Profile:
${JSON.stringify(userProfile, null, 2)}

Recent Performance Summary:
${JSON.stringify(recentPerformance, null, 2)}

Return strictly valid JSON:
{
  "readinessScore": 0-100 integer,
  "headline": "string",
  "recommendedRoles": [
    {
      "role": "string",
      "matchPercentage": 0-100 integer,
      "reason": "string"
    }
  ],
  "prioritySkillGaps": [
    {
      "skill": "string",
      "priority": "High" | "Medium" | "Low",
      "action": "string"
    }
  ],
  "weeklyActionPlan": ["string"],
  "interviewFocusAreas": ["string"]
}`;
  return generateJson({ systemInstruction, prompt, temperature: 0.5 });
}

module.exports = {
  DEFAULT_MODEL,
  normalizeModelId,
  chatWithMentor,
  generateInterviewQuestions,
  evaluateInterviewAnswer,
  generateAssessment,
  analyzeResume,
  enhanceResumeBullet,
  generateCareerRoadmap,
  explainTechnicalConcept,
  generatePersonalizedRecommendations,
};

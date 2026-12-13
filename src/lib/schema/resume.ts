import { z } from "zod";

export const HighlightSourceSchema = z.enum(["github", "linkedin", "manual", "ai"]);
export type HighlightSource = z.infer<typeof HighlightSourceSchema>;

export const HighlightSchema = z.object({
  id: z.string(),
  text: z.string().min(1),
  source: HighlightSourceSchema.default("manual"),
  locked: z.boolean().default(false),
  evidence: z.string().optional(),
  needsReview: z.boolean().optional(),
  claimWarning: z.string().optional(),
});
export type Highlight = z.infer<typeof HighlightSchema>;

export const ResumeThemeSchema = z.enum([
  "ats-2026",
  "classic-academic",
  "jake-ats",
  "minimal-mono",
  "compact-tech",
  "custom",
]);
export type ResumeTheme = z.infer<typeof ResumeThemeSchema>;

export const LayoutOverridesSchema = z.object({
  fontSize: z.number().min(8.5).max(11.5).optional(),
  marginV: z.number().min(0.28).max(0.7).optional(),
  marginH: z.number().min(0.32).max(0.7).optional(),
  sectionGap: z.number().min(3).max(10).optional(),
  itemGap: z.number().min(1.5).max(8).optional(),
});
export type LayoutOverrides = z.infer<typeof LayoutOverridesSchema>;

export const CareerStageSchema = z.enum(["entry", "experienced"]);
export type CareerStage = z.infer<typeof CareerStageSchema>;

export const ResumeMetaSchema = z.object({
  theme: ResumeThemeSchema.default("ats-2026"),
  careerStage: CareerStageSchema.default("entry"),
  targetPageCount: z.number().int().min(1).max(2).default(1),
  showEmptySections: z.boolean().default(true),
  customTemplateTypst: z.string().optional(),
  customTemplateName: z.string().optional(),
  lastSyncedAt: z.string().default(() => new Date().toISOString()),
  lockedFieldIds: z.array(z.string()).default([]),
  layoutOverrides: LayoutOverridesSchema.optional(),
});

export const BasicsSchema = z.object({
  name: z.string().default(""),
  label: z.string().default(""),
  email: z.string().default(""),
  phone: z.string().default(""),
  location: z.string().default(""),
  url: z.string().default(""),
  github: z.string().default(""),
  linkedin: z.string().default(""),
  summary: z.string().optional(),
});

export const WorkEntrySchema = z.object({
  id: z.string(),
  company: z.string(),
  position: z.string(),
  location: z.string().default(""),
  startDate: z.string().default(""),
  endDate: z.string().default("Present"),
  highlights: z.array(HighlightSchema).default([]),
});
export type WorkEntry = z.infer<typeof WorkEntrySchema>;

export const ProjectMetricsSchema = z.object({
  stars: z.number().optional(),
  forks: z.number().optional(),
  language: z.string().optional(),
});

export const ProjectEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  subtitle: z.string().optional(),
  repoFullName: z.string().optional(),
  url: z.string().default(""),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  techStack: z.array(z.string()).default([]),
  metrics: ProjectMetricsSchema.optional(),
  highlights: z.array(HighlightSchema).default([]),
  visible: z.boolean().default(true),
});
export type ProjectEntry = z.infer<typeof ProjectEntrySchema>;

export const EducationEntrySchema = z.object({
  id: z.string(),
  institution: z.string(),
  area: z.string().default(""),
  studyType: z.string().default(""),
  startDate: z.string().default(""),
  endDate: z.string().default(""),
  gpa: z.string().optional(),
  courses: z.array(z.string()).optional(),
});
export type EducationEntry = z.infer<typeof EducationEntrySchema>;

export const SkillCategorySchema = z.object({
  id: z.string(),
  category: z.string(),
  keywords: z.array(z.string()).default([]),
});
export type SkillCategory = z.infer<typeof SkillCategorySchema>;

export const AchievementEntrySchema = z.object({
  id: z.string(),
  title: z.string(),
  issuer: z.string().optional(),
  date: z.string().optional(),
  description: z.string().optional(),
});
export type AchievementEntry = z.infer<typeof AchievementEntrySchema>;

export const LeadershipEntrySchema = z.object({
  id: z.string(),
  role: z.string(),
  organization: z.string(),
  startDate: z.string().default(""),
  endDate: z.string().default("Present"),
  description: z.string().default(""),
});
export type LeadershipEntry = z.infer<typeof LeadershipEntrySchema>;

export const ResumeSchema = z.object({
  meta: ResumeMetaSchema.default({
    theme: "ats-2026",
    careerStage: "entry",
    targetPageCount: 1,
    showEmptySections: true,
    lastSyncedAt: new Date().toISOString(),
    lockedFieldIds: [],
  }),
  basics: BasicsSchema,
  work: z.array(WorkEntrySchema).default([]),
  projects: z.array(ProjectEntrySchema).default([]),
  education: z.array(EducationEntrySchema).default([]),
  leadership: z.array(LeadershipEntrySchema).default([]),
  skills: z.array(SkillCategorySchema).default([]),
  achievements: z.array(AchievementEntrySchema).default([]),
});
export type Resume = z.infer<typeof ResumeSchema>;

export const AIProviderModeSchema = z.enum(["hosted", "byok", "local"]);
export type AIProviderMode = z.infer<typeof AIProviderModeSchema>;

export const ByokProviderSchema = z.enum([
  "openai",
  "anthropic",
  "google",
  "groq",
  "openrouter",
]);
export type ByokProvider = z.infer<typeof ByokProviderSchema>;

export const AIProviderClientConfigSchema = z.object({
  mode: AIProviderModeSchema.default("hosted"),
  provider: ByokProviderSchema.optional(),
  model: z.string().optional(),
  baseURL: z.string().optional(),
  ephemeral: z.boolean().default(true),
});
export type AIProviderClientConfig = z.infer<typeof AIProviderClientConfigSchema>;

export const GitHubRepoDigestSchema = z.object({
  name: z.string(),
  fullName: z.string(),
  description: z.string().nullable(),
  url: z.string(),
  stars: z.number(),
  forks: z.number(),
  language: z.string().nullable(),
  topics: z.array(z.string()),
  updatedAt: z.string(),
  pushedAt: z.string(),
  readmeExcerpt: z.string().optional(),
  dependencies: z.array(z.string()).default([]),
  latestRelease: z
    .object({
      tagName: z.string(),
      name: z.string().nullable(),
      publishedAt: z.string().nullable(),
    })
    .optional(),
  recentMergedPrs: z.array(z.string()).default([]),
  recentCommits: z.array(z.string()).default([]),
});
export type GitHubRepoDigest = z.infer<typeof GitHubRepoDigestSchema>;

export const GitHubOrgDigestSchema = z.object({
  login: z.string(),
  description: z.string().nullable().optional(),
});
export type GitHubOrgDigest = z.infer<typeof GitHubOrgDigestSchema>;

export const GitHubDigestSchema = z.object({
  username: z.string(),
  name: z.string().nullable(),
  bio: z.string().nullable(),
  company: z.string().nullable(),
  location: z.string().nullable(),
  blog: z.string().nullable(),
  email: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  followers: z.number(),
  publicRepos: z.number(),
  fetchedAt: z.string(),
  organizations: z.array(GitHubOrgDigestSchema).default([]),
  repos: z.array(GitHubRepoDigestSchema),
});
export type GitHubDigest = z.infer<typeof GitHubDigestSchema>;

export const ResumePatchItemSchema = z.object({
  id: z.string(),
  section: z.enum(["projects", "work", "skills", "basics", "achievements"]),
  action: z.enum(["add", "update"]),
  targetId: z.string().optional(),
  title: z.string(),
  reason: z.string(),
  newHighlights: z.array(HighlightSchema).optional(),
  newProject: ProjectEntrySchema.optional(),
  newSkillKeywords: z
    .object({
      category: z.string(),
      keywords: z.array(z.string()),
    })
    .optional(),
  updatedSummary: z.string().optional(),
});
export type ResumePatchItem = z.infer<typeof ResumePatchItemSchema>;

export const ResumePatchSchema = z.object({
  summary: z.string(),
  items: z.array(ResumePatchItemSchema),
});
export type ResumePatch = z.infer<typeof ResumePatchSchema>;

export const TailorAnalysisSchema = z.object({
  matchScore: z.number().min(0).max(100),
  matchedKeywords: z.array(z.string()),
  missingKeywords: z.array(z.string()),
  tailoredSummary: z.string().optional(),
  reorderedProjectIds: z.array(z.string()),
  suggestedBulletUpdates: z.array(
    z.object({
      section: z.enum(["work", "projects"]),
      entryId: z.string(),
      highlightId: z.string().optional(),
      originalText: z.string().optional(),
      suggestedText: z.string(),
      reason: z.string(),
    })
  ),
});
export type TailorAnalysis = z.infer<typeof TailorAnalysisSchema>;

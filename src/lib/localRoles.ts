import type {
  CompanySummary,
  DesirabilityScore,
  FitAnalysis,
  FitRecommendation,
  RoleCaptureRequest,
  RoleCaptureResponse,
  RoleDetail,
  RoleListItem,
  RoleSkillItem,
  RoleStatus,
  RoleStatusChange,
  SkillDetail,
  SkillListItem,
  SkillRoleReference,
} from "./dataModels";
import {
  createLocalId,
  createNumericId,
  listStoreRecords,
  nowIso,
  saveStoreRecord,
} from "./localData";

interface LocalFitAnalysisRecord {
  id: string;
  roleId: number;
  fitScore: number;
  recommendation: FitRecommendation;
  coveredRequiredSkills: string[];
  missingRequiredSkills: string[];
  coveredPreferredSkills: string[];
  missingPreferredSkills: string[];
  rationale: string;
  provider: string;
  model: string;
  version: string;
  createdAt: string;
}

interface LocalDesirabilityScoreRecord {
  id: string;
  scoreId: number;
  roleId: number;
  companyId: number;
  totalScore: number;
  createdAt: string;
  cacheExpiresAt: string;
  provider: string;
  model: string;
  version: string;
}

interface LocalRoleRecord {
  id: string;
  roleId: number;
  companyId: number;
  companyName: string;
  companySlug: string;
  title: string;
  url: string;
  descriptionMd: string;
  status: RoleStatus;
  createdAt: string;
  updatedAt: string;
  requiredSkills: string[];
  preferredSkills: string[];
  /** Absent on records saved before status history was tracked. */
  statusHistory?: RoleStatusChange[];
}

interface LocalSkillRecord {
  id: string;
  skillId: number;
  name: string;
  category: string | null;
  roleRefs: Array<{
    roleId: number;
    company: string;
    title: string;
    status: RoleStatus;
    createdAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function extractSkillsFromText(text: string): { required: string[]; preferred: string[] } {
  const candidates = text
    .split(/\r?\n|,|\.|;|•/)
    .map((item) => item.trim())
    .filter((item) => item.length >= 2 && item.length <= 60);

  const unique = [...new Set(candidates)].slice(0, 8);
  return {
    required: unique.slice(0, Math.min(4, unique.length)),
    preferred: unique.slice(Math.min(4, unique.length), Math.min(6, unique.length)),
  };
}

function buildCompanySummary(record: LocalRoleRecord): CompanySummary {
  return {
    id: record.companyId,
    name: record.companyName,
    slug: record.companySlug,
    website: null,
    created_at: record.createdAt,
  };
}

function toRoleSkillItems(
  names: string[],
  requirementLevel: "required" | "preferred",
): RoleSkillItem[] {
  return names.map((name, index) => ({
    id: index + 1,
    name,
    requirement_level: requirementLevel,
  }));
}

function toRoleListItem(record: LocalRoleRecord): RoleListItem {
  return {
    id: record.roleId,
    company: record.companyName,
    title: record.title,
    salary_range: null,
    created_at: record.createdAt,
    skills_count: record.requiredSkills.length + record.preferredSkills.length,
    status: record.status,
    fit_score: null,
    fit_recommendation: null,
    desirability_score: null,
  };
}

function toFitAnalysis(record: LocalFitAnalysisRecord): FitAnalysis {
  return {
    id: Number.parseInt(record.id.replace(/\D/g, "").slice(-6) || "1", 10),
    role_id: record.roleId,
    fit_score: record.fitScore,
    recommendation: record.recommendation,
    covered_required_skills: record.coveredRequiredSkills,
    missing_required_skills: record.missingRequiredSkills,
    covered_preferred_skills: record.coveredPreferredSkills,
    missing_preferred_skills: record.missingPreferredSkills,
    rationale: record.rationale,
    rationale_citations: [],
    unsupported_claims: [],
    fallback_used: false,
    confidence_label: "medium",
    provider: record.provider,
    model: record.model,
    version: record.version,
    created_at: record.createdAt,
  };
}

function toDesirabilityScore(record: LocalDesirabilityScoreRecord): DesirabilityScore {
  return {
    id: record.scoreId,
    company_id: record.companyId,
    role_id: record.roleId,
    total_score: record.totalScore,
    factor_breakdown: [],
    score_scope: "company",
    fallback_used: false,
    cache_expires_at: record.cacheExpiresAt,
    is_stale: false,
    provider: record.provider,
    model: record.model,
    version: record.version,
    created_at: record.createdAt,
  };
}

function toRoleDetail(
  record: LocalRoleRecord,
  fitAnalysis: FitAnalysis | null,
  desirabilityScore: DesirabilityScore | null,
): RoleDetail {
  return {
    id: record.roleId,
    company: buildCompanySummary(record),
    title: record.title,
    team_division: null,
    salary: { min: null, max: null, currency: "USD" },
    url: record.url,
    skills: {
      required: toRoleSkillItems(record.requiredSkills, "required"),
      preferred: toRoleSkillItems(record.preferredSkills, "preferred"),
    },
    description_md: record.descriptionMd,
    created_at: record.createdAt,
    status: record.status,
    status_history: record.statusHistory ?? [],
    application_ops: null,
    interview_stage_timeline: [],
    latest_fit_analysis: fitAnalysis,
    latest_desirability_score: desirabilityScore,
  };
}

function toSkillListItem(record: LocalSkillRecord): SkillListItem {
  return {
    id: record.skillId,
    name: record.name,
    category: record.category,
    usage_count: record.roleRefs.length,
  };
}

function toSkillDetail(record: LocalSkillRecord): SkillDetail {
  const roles: SkillRoleReference[] = record.roleRefs.map((role) => ({
    id: role.roleId,
    company: role.company,
    title: role.title,
    status: role.status,
    created_at: role.createdAt,
  }));

  return {
    id: record.skillId,
    name: record.name,
    category: record.category,
    usage_count: record.roleRefs.length,
    roles,
  };
}

export async function listLocalRoles(): Promise<RoleListItem[]> {
  const records = await listStoreRecords<LocalRoleRecord>("roles");
  return records
    .map(toRoleListItem)
    .sort(
      (left, right) => new Date(right.created_at).getTime() - new Date(left.created_at).getTime(),
    );
}

export async function getLocalRole(roleId: number): Promise<RoleDetail> {
  const records = await listStoreRecords<LocalRoleRecord>("roles");
  const record = records.find((item) => item.roleId === roleId);
  if (!record) {
    throw new Error("Role not found in local workspace.");
  }

  const fitRecords = await listStoreRecords<LocalFitAnalysisRecord>("fitAnalyses");
  const scoreRecords = await listStoreRecords<LocalDesirabilityScoreRecord>("desirabilityScores");

  const latestFitRecord = fitRecords
    .filter((item) => item.roleId === roleId)
    .sort(
      (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
    )[0];

  const latestScoreRecord = scoreRecords
    .filter((item) => item.roleId === roleId)
    .sort(
      (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
    )[0];

  return toRoleDetail(
    record,
    latestFitRecord ? toFitAnalysis(latestFitRecord) : null,
    latestScoreRecord ? toDesirabilityScore(latestScoreRecord) : null,
  );
}

export async function updateLocalRoleStatus(
  roleId: number,
  status: RoleStatus,
): Promise<RoleListItem> {
  const records = await listStoreRecords<LocalRoleRecord>("roles");
  const record = records.find((item) => item.roleId === roleId);
  if (!record) {
    throw new Error("Role not found in local workspace.");
  }

  if (record.status === status) {
    return toRoleListItem(record);
  }

  const changedAt = nowIso();
  const updated: LocalRoleRecord = {
    ...record,
    status,
    statusHistory: [
      ...(record.statusHistory ?? []),
      { from_status: record.status, to_status: status, changed_at: changedAt },
    ],
    updatedAt: changedAt,
  };

  await saveStoreRecord("roles", updated);
  return toRoleListItem(updated);
}

export async function listLocalSkills(): Promise<SkillListItem[]> {
  const records = await listStoreRecords<LocalSkillRecord>("skills");
  return records.map(toSkillListItem).sort((left, right) => right.usage_count - left.usage_count);
}

export async function getLocalSkill(skillId: number): Promise<SkillDetail> {
  const records = await listStoreRecords<LocalSkillRecord>("skills");
  const record = records.find((item) => item.skillId === skillId);
  if (!record) {
    throw new Error("Skill not found in local workspace.");
  }
  return toSkillDetail(record);
}

export async function captureLocalRole(request: RoleCaptureRequest): Promise<RoleCaptureResponse> {
  const timestamp = nowIso();
  const roleId = createNumericId();
  const companyName =
    request.url === "pasted-role-description" ? "Pasted Company" : "Imported Company";
  const title = request.fallback_text?.split(/\r?\n/)[0]?.slice(0, 80) || "Captured Role";
  const skills = extractSkillsFromText(request.fallback_text ?? title);
  const companySlug = slugify(companyName);
  const companyId = createNumericId();

  const roleRecord: LocalRoleRecord = {
    id: createLocalId("role"),
    roleId,
    companyId,
    companyName,
    companySlug,
    title,
    url: request.url,
    descriptionMd: request.fallback_text ?? "",
    status: "open",
    createdAt: timestamp,
    updatedAt: timestamp,
    requiredSkills: skills.required,
    preferredSkills: skills.preferred,
  };

  await saveStoreRecord("roles", roleRecord);

  const skillRecords = await listStoreRecords<LocalSkillRecord>("skills");
  const allSkillNames = [...skills.required, ...skills.preferred];

  for (const [index, skillName] of allSkillNames.entries()) {
    const existing = skillRecords.find(
      (item) => item.name.toLowerCase() === skillName.toLowerCase(),
    );
    const roleRef = {
      roleId,
      company: companyName,
      title,
      status: "open" as RoleStatus,
      createdAt: timestamp,
    };

    if (existing) {
      await saveStoreRecord("skills", {
        ...existing,
        updatedAt: timestamp,
        roleRefs: [...existing.roleRefs, roleRef],
      });
      continue;
    }

    await saveStoreRecord("skills", {
      id: createLocalId("skill"),
      skillId: createNumericId(),
      name: skillName,
      category: null,
      roleRefs: [roleRef],
      createdAt: timestamp,
      updatedAt: timestamp,
    } satisfies LocalSkillRecord);
  }

  return {
    status: "success",
    role_id: roleId,
    company: companyName,
    title,
    skills_extracted: allSkillNames.length,
    processing_time_seconds: 0.1,
  };
}

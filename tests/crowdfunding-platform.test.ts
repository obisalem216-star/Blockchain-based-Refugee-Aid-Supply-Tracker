// crowdfunding-platform.test.ts
import { describe, expect, it, vi, beforeEach } from "vitest";

// Interfaces for type safety
interface ClarityResponse<T> {
  ok: boolean;
  value: T | number; // number for error codes
}

interface ProjectRecord {
  creator: string;
  title: string;
  description: string;
  funding_goal: number;
  amount_raised: number;
  deadline: number;
  status: string;
  created_at: number;
  last_updated: number;
}

interface ContributionRecord {
  amount: number;
  timestamp: number;
}

interface MilestoneRecord {
  description: string;
  funds_to_release: number;
  status: string;
  approvals: string[];
  approval_count: number;
  submitted_at: number;
}

interface ContractState {
  total_projects: number;
  total_funded: number;
  admin: string;
  projects: Map<string, ProjectRecord>;
  contributions: Map<string, ContributionRecord>; // Key as `${projectId}_${contributor}`
  milestones: Map<string, MilestoneRecord>; // Key as `${projectId}_${milestoneId}`
  milestone_counters: Map<string, number>;
  verifiers: Map<string, { role: string; active: boolean }>;
}

// Mock contract implementation
class CrowdfundingPlatformMock {
  private state: ContractState = {
    total_projects: 0,
    total_funded: 0,
    admin: "deployer",
    projects: new Map(),
    contributions: new Map(),
    milestones: new Map(),
    milestone_counters: new Map(),
    verifiers: new Map(),
  };

  private ERR_UNAUTHORIZED = 100;
  private ERR_INVALID_PROJECT = 101;
  private ERR_INVALID_AMOUNT = 102;
  private ERR_INVALID_DEADLINE = 103;
  private ERR_INVALID_DESCRIPTION = 104;
  private ERR_PROJECT_EXISTS = 105;
  private ERR_NOT_FUNDED = 106;
  private ERR_ALREADY_FUNDED = 107;
  private ERR_DEADLINE_PASSED = 108;
  private ERR_INVALID_MILESTONE = 109;
  private ERR_ALREADY_APPROVED = 110;
  private ERR_INSUFFICIENT_APPROVALS = 111;
  private REQUIRED_APPROVALS = 2;
  private MAX_DESCRIPTION_LEN = 500;
  private MAX_TITLE_LEN = 100;
  private MAX_MILESTONE_LEN = 200;
  private current_block_height = 100;

  private incrementBlockHeight(amount: number = 1) {
    this.current_block_height += amount;
  }

  setAdmin(caller: string, newAdmin: string): ClarityResponse<boolean> {
    if (caller !== this.state.admin) {
      return { ok: false, value: this.ERR_UNAUTHORIZED };
    }
    this.state.admin = newAdmin;
    return { ok: true, value: true };
  }

  addVerifier(caller: string, verifier: string, role: string): ClarityResponse<boolean> {
    if (caller !== this.state.admin) {
      return { ok: false, value: this.ERR_UNAUTHORIZED };
    }
    this.state.verifiers.set(verifier, { role, active: true });
    return { ok: true, value: true };
  }

  removeVerifier(caller: string, verifier: string): ClarityResponse<boolean> {
    if (caller !== this.state.admin) {
      return { ok: false, value: this.ERR_UNAUTHORIZED };
    }
    this.state.verifiers.set(verifier, { role: "", active: false });
    return { ok: true, value: true };
  }

  createProject(caller: string, id: string, title: string, description: string, fundingGoal: number, deadline: number): ClarityResponse<boolean> {
    if (this.state.projects.has(id)) {
      return { ok: false, value: this.ERR_PROJECT_EXISTS };
    }
    if (id.length === 0) {
      return { ok: false, value: this.ERR_INVALID_PROJECT };
    }
    if (title.length === 0 || title.length > this.MAX_TITLE_LEN) {
      return { ok: false, value: this.ERR_INVALID_TITLE };
    }
    if (description.length === 0 || description.length > this.MAX_DESCRIPTION_LEN) {
      return { ok: false, value: this.ERR_INVALID_DESCRIPTION };
    }
    if (fundingGoal <= 0) {
      return { ok: false, value: this.ERR_INVALID_AMOUNT };
    }
    if (deadline <= this.current_block_height) {
      return { ok: false, value: this.ERR_INVALID_DEADLINE };
    }
    this.state.projects.set(id, {
      creator: caller,
      title,
      description,
      funding_goal: fundingGoal,
      amount_raised: 0,
      deadline,
      status: "active",
      created_at: this.current_block_height,
      last_updated: this.current_block_height,
    });
    this.state.total_projects += 1;
    this.incrementBlockHeight();
    return { ok: true, value: true };
  }

  contribute(caller: string, projectId: string, amount: number): ClarityResponse<boolean> {
    const project = this.state.projects.get(projectId);
    if (!project) {
      return { ok: false, value: this.ERR_INVALID_PROJECT };
    }
    if (project.status !== "active") {
      return { ok: false, value: this.ERR_INVALID_PROJECT };
    }
    if (this.current_block_height > project.deadline) {
      return { ok: false, value: this.ERR_DEADLINE_PASSED };
    }
    if (amount <= 0) {
      return { ok: false, value: this.ERR_INVALID_AMOUNT };
    }
    const newRaised = project.amount_raised + amount;
    this.state.contributions.set(`${projectId}_${caller}`, { amount, timestamp: this.current_block_height });
    project.amount_raised = newRaised;
    project.last_updated = this.current_block_height;
    if (newRaised >= project.funding_goal) {
      project.status = "funded";
      this.state.total_funded += 1;
    }
    this.incrementBlockHeight();
    return { ok: true, value: true };
  }

  submitMilestone(caller: string, projectId: string, description: string, fundsToRelease: number): ClarityResponse<number> {
    const project = this.state.projects.get(projectId);
    if (!project) {
      return { ok: false, value: this.ERR_INVALID_PROJECT };
    }
    if (project.creator !== caller) {
      return { ok: false, value: this.ERR_UNAUTHORIZED };
    }
    if (project.status !== "funded") {
      return { ok: false, value: this.ERR_NOT_FUNDED };
    }
    if (fundsToRelease <= 0 || fundsToRelease > project.amount_raised) {
      return { ok: false, value: this.ERR_INVALID_AMOUNT };
    }
    if (description.length > this.MAX_MILESTONE_LEN) {
      return { ok: false, value: this.ERR_INVALID_MILESTONE };
    }
    const counter = this.state.milestone_counters.get(projectId) ?? 0;
    const newId = counter + 1;
    this.state.milestones.set(`${projectId}_${newId}`, {
      description,
      funds_to_release: fundsToRelease,
      status: "pending",
      approvals: [],
      approval_count: 0,
      submitted_at: this.current_block_height,
    });
    this.state.milestone_counters.set(projectId, newId);
    this.incrementBlockHeight();
    return { ok: true, value: newId };
  }

  approveMilestone(caller: string, projectId: string, milestoneId: number): ClarityResponse<boolean> {
    if (!this.state.verifiers.get(caller)?.active) {
      return { ok: false, value: this.ERR_UNAUTHORIZED };
    }
    const milestoneKey = `${projectId}_${milestoneId}`;
    const milestone = this.state.milestones.get(milestoneKey);
    if (!milestone) {
      return { ok: false, value: this.ERR_INVALID_MILESTONE };
    }
    if (milestone.approvals.includes(caller)) {
      return { ok: false, value: this.ERR_ALREADY_APPROVED };
    }
    milestone.approvals.push(caller);
    milestone.approval_count += 1;
    if (milestone.approval_count >= this.REQUIRED_APPROVALS) {
      milestone.status = "approved";
      const project = this.state.projects.get(projectId)!;
      // Mock fund release
      milestone.status = "released";
      project.last_updated = this.current_block_height;
    }
    this.incrementBlockHeight();
    return { ok: true, value: true };
  }

  refundContributors(caller: string, projectId: string): ClarityResponse<boolean> {
    if (caller !== this.state.admin) {
      return { ok: false, value: this.ERR_UNAUTHORIZED };
    }
    const project = this.state.projects.get(projectId);
    if (!project) {
      return { ok: false, value: this.ERR_INVALID_PROJECT };
    }
    if (project.status !== "active") {
      return { ok: false, value: this.ERR_INVALID_PROJECT };
    }
    if (this.current_block_height <= project.deadline) {
      return { ok: false, value: this.ERR_DEADLINE_PASSED };
    }
    project.status = "failed";
    project.last_updated = this.current_block_height;
    // Assume off-chain refund logic
    this.incrementBlockHeight();
    return { ok: true, value: true };
  }

  getProjectDetails(projectId: string): ClarityResponse<ProjectRecord | null> {
    return { ok: true, value: this.state.projects.get(projectId) ?? null };
  }

  getContribution(projectId: string, contributor: string): ClarityResponse<ContributionRecord | null> {
    return { ok: true, value: this.state.contributions.get(`${projectId}_${contributor}`) ?? null };
  }

  getMilestoneDetails(projectId: string, milestoneId: number): ClarityResponse<MilestoneRecord | null> {
    return { ok: true, value: this.state.milestones.get(`${projectId}_${milestoneId}`) ?? null };
  }

  getMilestoneCount(projectId: string): ClarityResponse<number> {
    return { ok: true, value: this.state.milestone_counters.get(projectId) ?? 0 };
  }

  isVerifierActive(verifier: string): boolean {
    return this.state.verifiers.get(verifier)?.active ?? false;
  }

  getTotalProjects(): ClarityResponse<number> {
    return { ok: true, value: this.state.total_projects };
  }

  getTotalFunded(): ClarityResponse<number> {
    return { ok: true, value: this.state.total_funded };
  }

  getAdmin(): ClarityResponse<string> {
    return { ok: true, value: this.state.admin };
  }
}

// Test setup
const accounts = {
  deployer: "deployer",
  creator: "wallet_1",
  contributor: "wallet_2",
  verifier1: "wallet_3",
  verifier2: "wallet_4",
  unauthorized: "wallet_5",
};

describe("CrowdfundingPlatform Contract", () => {
  let contract: CrowdfundingPlatformMock;

  beforeEach(() => {
    contract = new CrowdfundingPlatformMock();
    vi.resetAllMocks();
  });

  it("should allow creator to create project", () => {
    const result = contract.createProject(
      accounts.creator,
      "proj-001",
      "Aid Camp Supplies",
      "Provide food and blankets",
      1000,
      200
    );
    expect(result).toEqual({ ok: true, value: true });
    const details = contract.getProjectDetails("proj-001");
    expect(details.value).toEqual(expect.objectContaining({
      title: "Aid Camp Supplies",
      funding_goal: 1000,
      status: "active",
    }));
    expect(contract.getTotalProjects()).toEqual({ ok: true, value: 1 });
  });

  it("should prevent duplicate project IDs", () => {
    contract.createProject(accounts.creator, "proj-001", "Aid", "Desc", 1000, 200);
    const result = contract.createProject(accounts.creator, "proj-001", "Aid", "Desc", 1000, 200);
    expect(result).toEqual({ ok: false, value: 105 });
  });

  it("should allow contributions to active project", () => {
    contract.createProject(accounts.creator, "proj-001", "Aid", "Desc", 1000, 200);
    const result = contract.contribute(accounts.contributor, "proj-001", 500);
    expect(result).toEqual({ ok: true, value: true });
    const contribution = contract.getContribution("proj-001", accounts.contributor);
    expect(contribution.value).toEqual(expect.objectContaining({ amount: 500 }));
    const details = contract.getProjectDetails("proj-001");
    expect(details.value?.amount_raised).toBe(500);
  });

  it("should mark project as funded when goal reached", () => {
    contract.createProject(accounts.creator, "proj-001", "Aid", "Desc", 1000, 200);
    contract.contribute(accounts.contributor, "proj-001", 1000);
    const details = contract.getProjectDetails("proj-001");
    expect(details.value?.status).toBe("funded");
    expect(contract.getTotalFunded()).toEqual({ ok: true, value: 1 });
  });

  it("should prevent contributions past deadline", () => {
    contract.createProject(accounts.creator, "proj-001", "Aid", "Desc", 1000, 101);
    contract.incrementBlockHeight(10);
    const result = contract.contribute(accounts.contributor, "proj-001", 500);
    expect(result).toEqual({ ok: false, value: 108 });
  });

  it("should allow creator to submit milestone", () => {
    contract.createProject(accounts.creator, "proj-001", "Aid", "Desc", 1000, 200);
    contract.contribute(accounts.contributor, "proj-001", 1000);
    const result = contract.submitMilestone(accounts.creator, "proj-001", "Deliver food", 500);
    expect(result).toEqual({ ok: true, value: 1 });
    const milestone = contract.getMilestoneDetails("proj-001", 1);
    expect(milestone.value).toEqual(expect.objectContaining({
      description: "Deliver food",
      funds_to_release: 500,
      status: "pending",
    }));
    expect(contract.getMilestoneCount("proj-001")).toEqual({ ok: true, value: 1 });
  });

  it("should prevent non-creator from submitting milestone", () => {
    contract.createProject(accounts.creator, "proj-001", "Aid", "Desc", 1000, 200);
    contract.contribute(accounts.contributor, "proj-001", 1000);
    const result = contract.submitMilestone(accounts.unauthorized, "proj-001", "Deliver food", 500);
    expect(result).toEqual({ ok: false, value: 100 });
  });

  it("should allow verifiers to approve milestone and release funds", () => {
    contract.createProject(accounts.creator, "proj-001", "Aid", "Desc", 1000, 200);
    contract.contribute(accounts.contributor, "proj-001", 1000);
    contract.addVerifier(accounts.deployer, accounts.verifier1, "inspector");
    contract.addVerifier(accounts.deployer, accounts.verifier2, "auditor");
    contract.submitMilestone(accounts.creator, "proj-001", "Deliver food", 500);
    const approve1 = contract.approveMilestone(accounts.verifier1, "proj-001", 1);
    expect(approve1).toEqual({ ok: true, value: true });
    const milestone1 = contract.getMilestoneDetails("proj-001", 1);
    expect(milestone1.value?.status).toBe("pending");
    const approve2 = contract.approveMilestone(accounts.verifier2, "proj-001", 1);
    expect(approve2).toEqual({ ok: true, value: true });
    const milestone2 = contract.getMilestoneDetails("proj-001", 1);
    expect(milestone2.value?.status).toBe("released");
    expect(milestone2.value?.approval_count).toBe(2);
  });

  it("should prevent duplicate milestone approvals", () => {
    contract.createProject(accounts.creator, "proj-001", "Aid", "Desc", 1000, 200);
    contract.contribute(accounts.contributor, "proj-001", 1000);
    contract.addVerifier(accounts.deployer, accounts.verifier1, "inspector");
    contract.submitMilestone(accounts.creator, "proj-001", "Deliver food", 500);
    contract.approveMilestone(accounts.verifier1, "proj-001", 1);
    const result = contract.approveMilestone(accounts.verifier1, "proj-001", 1);
    expect(result).toEqual({ ok: false, value: 110 });
  });

  it("should allow admin to refund contributors for failed project", () => {
    contract.createProject(accounts.creator, "proj-001", "Aid", "Desc", 1000, 101);
    contract.contribute(accounts.contributor, "proj-001", 500);
    contract.incrementBlockHeight(10);
    const result = contract.refundContributors(accounts.deployer, "proj-001");
    expect(result).toEqual({ ok: true, value: true });
    const details = contract.getProjectDetails("proj-001");
    expect(details.value?.status).toBe("failed");
  });

  it("should prevent refund before deadline", () => {
    contract.createProject(accounts.creator, "proj-001", "Aid", "Desc", 1000, 200);
    contract.contribute(accounts.contributor, "proj-001", 500);
    const result = contract.refundContributors(accounts.deployer, "proj-001");
    expect(result).toEqual({ ok: false, value: 108 });
  });
});
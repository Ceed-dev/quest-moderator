export interface TaskSubmission {
  id: string
  userId: string
  questId: string
  taskId: string
  status: "pending" | "approved" | "rejected"
  evidence: {
    url: string
    type: string
  }[]
  createdAt: Date
  moderatedAt?: Date
  moderatorId?: string
  points?: number
  note?: string
}

export interface ModerationRequest {
  submissionId: string
  decision: "approve" | "reject"
  points?: number
  note?: string
}

import { Card, CardContent, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import type { TaskSubmission } from "@/types/submission"
import Link from "next/link"
import Image from "next/image"

interface SubmissionCardProps {
  submission: TaskSubmission
}

export function SubmissionCard({ submission }: SubmissionCardProps) {
  const imageUrl = submission.evidence?.[0]?.url || "/official-document-stack.png"

  return (
    <Card className="overflow-hidden shadow-md hover:shadow-lg transition-shadow">
      <CardContent className="p-0">
        <div className="relative h-40 w-full">
          <Image
            src={imageUrl || "/placeholder.svg"}
            alt="Submission evidence"
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
        </div>
        <div className="p-4 space-y-2">
          <div className="text-sm text-muted-foreground">User: {submission.userId}</div>
          <div className="text-sm text-muted-foreground">
            Quest: {submission.questId} / Task: {submission.taskId}
          </div>
          <div className="text-xs text-muted-foreground">
            {submission.createdAt.toLocaleDateString()} {submission.createdAt.toLocaleTimeString()}
          </div>
        </div>
      </CardContent>
      <CardFooter className="p-4 pt-0">
        <Button asChild className="w-full">
          <Link href={`/review/${submission.id}`}>Review</Link>
        </Button>
      </CardFooter>
    </Card>
  )
}

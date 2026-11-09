import React from "react";
import { Badge } from "@/components/ui/badge";

interface EnquiryStatusBadgeProps {
  status: string;
}

export function EnquiryStatusBadge({ status }: EnquiryStatusBadgeProps) {
  switch (status.toLowerCase()) {
    case "new":
      return <Badge variant="default">New Lead</Badge>;
    case "contacted":
      return <Badge variant="success">Contacted</Badge>;
    case "closed":
      return <Badge variant="secondary">Closed</Badge>;
    case "spam":
      return <Badge variant="destructive">Spam</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}


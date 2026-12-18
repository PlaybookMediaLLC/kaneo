import { useMutation } from "@tanstack/react-query";
import type { PortalProblem } from "../../core/types";
import {
  createTrack,
  type CreateTrackRequest,
  type CreateTrackResponse,
} from "../../api/help-center/create-track";
// Generated with --invalidates none: the mutation changes no query that the app caches.
export function useCreateTrack() {
  return useMutation<CreateTrackResponse, PortalProblem, CreateTrackRequest>({
    mutationFn: (input) => createTrack(input),
  });
}

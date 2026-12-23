/* STAGE — what a record needs to go on, who has to approve it, and the documents before and
   after it. They read the backend's answer; none of them decides a rule. */
export {
  DocumentTrail,
  type DocumentTrailProps,
  type TrailDocument,
  type TrailStep,
} from "@sincpro/web-ui/components/stage/DocumentTrail";
export {
  Requirements,
  type RequirementsProps,
} from "@sincpro/web-ui/components/stage/Requirements";
export {
  Signatures,
  type SignaturesProps,
} from "@sincpro/web-ui/components/stage/Signatures";
export {
  type Requirement,
  requirementsLeft,
  type Signature,
  type SignatureState,
} from "@sincpro/web-ui/components/stage/stage";

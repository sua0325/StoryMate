import { normalizeWorld } from "@/lib/schemas";
import WorldEditor from "@/components/WorldEditor";

export default function NewWorld() {
  return <WorldEditor creationWizard initial={{ name: "", data: normalizeWorld({}) }} />;
}

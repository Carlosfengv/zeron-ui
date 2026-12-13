import { createRoot } from "react-dom/client";
import { Checkbox } from "@zeron/ui/checkbox";
import { CheckboxGroup, CheckboxItem } from "@zeron/ui/checkbox-group";
import { Input } from "@zeron/ui/input";
import { InputGroup, InputGroupInput } from "@zeron/ui/input-group";
import { RadioGroup, RadioGroupItem } from "@zeron/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@zeron/ui/select";
import { WorkflowZoomSelect } from "../../packages/blocks/src/application/traffic-rules-01/workflow-zoom-select";

createRoot(document.getElementById("root")!).render(
  <form className="flex flex-col items-start gap-3 bg-surface-floating p-4">
    <Input aria-label="Project name" />
    <InputGroup aria-label="Search">
      <InputGroupInput aria-label="Search projects" />
    </InputGroup>
    <Select defaultValue="team">
      <SelectTrigger aria-label="Visibility" />
      <SelectContent><SelectItem value="team">Team only</SelectItem></SelectContent>
    </Select>
    <Select defaultValue="auto">
      <SelectTrigger aria-label="Width" variant="inspector" />
      <SelectContent><SelectItem value="auto">Auto</SelectItem></SelectContent>
    </Select>
    <WorkflowZoomSelect ariaLabel="Zoom" value={100} onChange={() => {}} />
    <Checkbox aria-label="Notify me" />
    <Checkbox aria-label="Accept terms" aria-invalid />
    <CheckboxGroup checkedIndices={new Set()}>
      <CheckboxItem label="Archive" index={0} checked={false} onToggle={() => {}} />
    </CheckboxGroup>
    <RadioGroup aria-label="Delivery">
      <RadioGroupItem value="email" aria-label="Email" />
      <RadioGroupItem value="sms" aria-label="SMS" aria-invalid />
    </RadioGroup>
  </form>,
);

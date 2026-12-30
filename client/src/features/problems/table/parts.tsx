import { labelOf, type Choice } from "./options";

export const Badge = ({
  prefix,
  value,
  options,
}: {
  prefix: string;
  value: unknown;
  options: readonly Choice[];
}) => (
  <span className={`pr-badge ${prefix}-${String(value).toLowerCase()}`}>
    {labelOf(options, value)}
  </span>
);

export const Options = ({ options }: { options: readonly Choice[] }) =>
  options.map((o) => (
    <option key={o.value} value={o.value}>
      {o.label}
    </option>
  ));

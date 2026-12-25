// A device in a list: what it is, a small line under it, and what can be done
// with it (children).
const DeviceRow = ({ Icon, name, detail, children }) => (
  <li className="flex min-h-14 items-center gap-4 py-2">
    <Icon aria-hidden="true" className="size-5.5 shrink-0 text-muted-foreground" />
    <span className="min-w-0 flex-1">
      <span className="block truncate font-medium">{name}</span>
      <span className="block truncate text-sm text-muted-foreground">{detail}</span>
    </span>
    {children}
  </li>
);

export default DeviceRow;

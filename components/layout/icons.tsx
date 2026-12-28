type IconProps = { size?: number };

function Icon({ children, size = 18 }: IconProps & { children: React.ReactNode }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
}

export const OverviewIcon = (props: IconProps) => <Icon {...props}><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></Icon>;
export const OperationsIcon = (props: IconProps) => <Icon {...props}><circle cx="5" cy="5" r="2"/><circle cx="19" cy="12" r="2"/><circle cx="5" cy="19" r="2"/><path d="M7 5h5v7h5M7 19h5v-7"/></Icon>;
export const InitiativeIcon = (props: IconProps) => <Icon {...props}><path d="M4 6h16M4 12h11M4 18h16"/><circle cx="18" cy="12" r="2"/></Icon>;
export const PerformanceIcon = (props: IconProps) => <Icon {...props}><path d="M4 19V5M4 19h16"/><path d="m7 15 3-4 3 2 5-7"/></Icon>;
export const DocumentIcon = (props: IconProps) => <Icon {...props}><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></Icon>;
export const PrivacyIcon = (props: IconProps) => <Icon {...props}><path d="M12 2.5 20 6v5c0 5.2-3.6 8.6-8 10.5C7.6 19.6 4 16.2 4 11V6z"/><path d="m8.5 11.8 2.4 2.4 4.6-4.8"/></Icon>;
export const ReviewIcon = (props: IconProps) => <Icon {...props}><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M8 14h3M8 17h5"/></Icon>;
export const DecisionIcon = (props: IconProps) => <Icon {...props}><path d="M5 5h14v14H5zM8 9h8M8 13h5M8 16l2 2 5-5"/></Icon>;
export const ArrowIcon = (props: IconProps) => <Icon {...props}><path d="M5 12h13M13 6l6 6-6 6"/></Icon>;
export const ChevronIcon = (props: IconProps) => <Icon {...props}><path d="m7 9 5 5 5-5"/></Icon>;
export const MenuIcon = (props: IconProps) => <Icon {...props}><path d="M4 8h16M4 16h16"/></Icon>;
export const CloseIcon = (props: IconProps) => <Icon {...props}><path d="M5 5l14 14M19 5 5 19"/></Icon>;

export const MapIcon = (props: IconProps) => <Icon {...props}><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/></Icon>;
export const FolderIcon = (props: IconProps) => <Icon {...props}><path d="M3 6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18"/></Icon>;
export const HelpIcon = (props: IconProps) => <Icon {...props}><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1-1.5 2.5M12 17h.01"/></Icon>;

export const ReportIcon = (props: IconProps) => <Icon {...props}><path d="M5 3h10l4 4v14H5zM14 3v5h5M9 17v-3m3 3v-6m3 6v-4"/></Icon>;

export const audiences = [
  { label: "Construction Companies", to: "/construction-companies" },
  { label: "Real Estate Investors & Property Owners", to: "/real-estate-investors" },
] as const;
export const services = [
  { label: "Bookkeeping & Payroll", to: "/bookkeeping-payroll" },
  { label: "Tax Preparation", to: "/tax-preparation" },
  { label: "Estimating & Takeoffs", to: "/estimating-takeoffs" },
  { label: "Project Coordination & Support", to: "/project-coordination" },
  { label: "Marketing Services", to: "/marketing" },
  { label: "Management Reporting & Custom Dashboards", to: "/management-reporting" },
  { label: "Property Management Support", to: "/property-management-support" },
] as const;
export type ServiceName = (typeof services)[number]["label"];
export const simpleLinks = [
  { label: "Home", to: "/" },
  { label: "About", to: "/about" },
] as const;
export const endLinks = [
  { label: "Testimonials", to: "/testimonials" },
  { label: "Pricing", to: "/pricing" },
  { label: "Sample Work", to: "/sample-work" },
  { label: "Blog", to: "/blog" },
  { label: "News & Events", to: "/news-events" },
  { label: "Contact", to: "/contact" },
] as const;

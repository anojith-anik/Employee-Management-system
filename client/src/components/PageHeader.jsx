const PageHeader = ({ title, subtitle, action }) => (
  <div className="page-header flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <h1 className="page-title">{title}</h1>
      <p className="page-subtitle">{subtitle}</p>
    </div>
    {action}
  </div>
);

export default PageHeader;

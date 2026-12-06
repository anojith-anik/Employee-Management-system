const avatarColors = [
  "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
  "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
];

const EmployeeAvatar = ({ employee, className = "" }) => {
  const name = `${employee.firstName} ${employee.lastName}`;
  const colorIndex = [...name].reduce((total, character) => total + character.charCodeAt(0), 0) % avatarColors.length;

  return (
    <span title={name} className={`grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold ${avatarColors[colorIndex]} ${className}`}>
      {employee.firstName?.[0]}{employee.lastName?.[0]}
    </span>
  );
};

export default EmployeeAvatar;

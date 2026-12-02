const LoginLeftSide = () => {
  return (
    <div className="relative hidden w-1/2 items-center overflow-hidden border-r border-slate-200 bg-indigo-950 md:flex">
      <div className="absolute -left-30 -top-30 h-72 w-72 rounded-full bg-indigo-500/20 blur-3xl"></div>
      <div className="relative z-10 w-full px-8 lg:px-12">
        <h1 className="mb-6 text-4xl font-medium leading-tight tracking-tight text-white lg:text-5xl">
          Employee <br /> Management System
        </h1>
        <p className="max-w-md text-lg leading-relaxed text-slate-400">
          Streamline your workforce operations, track attendance, manage payroll, and empower your team securely.
        </p>
      </div>
    </div>
  );
};

export default LoginLeftSide;

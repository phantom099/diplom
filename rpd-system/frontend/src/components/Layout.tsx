import { Link, Outlet, useLocation } from "react-router-dom";

export default function Layout() {
  const loc = useLocation();

  const navLinkStyle = (to: string) => ({
    padding: "10px 14px",
    borderRadius: 10,
    textDecoration: "none",
    color: loc.pathname === to ? "#1d4ed8" : "#374151",
    background: loc.pathname === to ? "rgba(37, 99, 235, 0.10)" : "transparent",
    fontWeight: 600,
  });

  return (
    <div
      style={{
        maxWidth: 1280,
        margin: "0 auto",
        padding: "24px 20px 48px",
        fontFamily: "Inter, system-ui, sans-serif",
      }}
    >
      <header
        style={{
          display: "flex",
          gap: 16,
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 24,
          padding: "16px 18px",
          background: "rgba(255,255,255,0.88)",
          border: "1px solid #e5e7eb",
          borderRadius: 16,
          boxShadow: "0 10px 30px rgba(17, 24, 39, 0.06)",
          backdropFilter: "blur(10px)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <h2 style={{ margin: 0, color: "#111827" }}>RPD System</h2>
          <nav style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link to="/upload" style={navLinkStyle("/upload")}>
              Загрузка плана
            </Link>
            <Link to="/disciplines" style={navLinkStyle("/disciplines")}>
              Дисциплины
            </Link>
          </nav>
        </div>
      </header>

      <main
        style={{
          background: "rgba(255,255,255,0.92)",
          border: "1px solid #e5e7eb",
          borderRadius: 20,
          padding: 24,
          boxShadow: "0 10px 30px rgba(17, 24, 39, 0.06)",
        }}
      >
        <Outlet />
      </main>
    </div>
  );
}
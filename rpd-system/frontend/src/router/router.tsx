import { createBrowserRouter, Navigate } from "react-router-dom";

import Layout from "../components/Layout";
import UploadPlanPage from "../pages/UploadPlanPage/UploadPlanPage";
import DisciplinesPage from "../pages/DisciplinesPage/DisciplinesPage";
import DisciplinePage from "../pages/DisciplinePage/DisciplinePage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/upload" replace /> },

      { path: "upload", element: <UploadPlanPage /> },

      // список
      { path: "disciplines", element: <DisciplinesPage /> },

      // ОДНА дисциплина (внимание: discipline, не disciplines)
      { path: "discipline/:index", element: <DisciplinePage /> },
    ],
  },
]);

import useAppController from './hooks/useAppController.js';
import AuthView from './components/AuthView.jsx';
import OnboardingQuestionnaire from './components/OnboardingQuestionnaire.jsx';
import AdminDashboard from './components/AdminDashboard.jsx';
import DoctorDashboard from './components/DoctorDashboard.jsx';
import PatientDashboard from './components/PatientDashboard.jsx';

export default function App() {
  const app = useAppController();
  const { currentUser, profileSurveyOpen } = app;

  if (!currentUser) return <AuthView app={app} />;
  if (currentUser.role === 'Patient' && profileSurveyOpen) return <OnboardingQuestionnaire app={app} />;
  if (currentUser.role === 'Admin') return <AdminDashboard app={app} />;
  if (currentUser.role === 'Doctor') return <DoctorDashboard app={app} />;
  return <PatientDashboard app={app} />;
}

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import PublicLayout from "@/components/layout/PublicLayout";
import AdminLayout from "@/components/admin/AdminLayout";
import InstallPWA from "@/components/pwa/InstallPWA";
import ReloadPrompt from "@/components/pwa/ReloadPrompt";
import NotificationPrompt from "@/components/pwa/NotificationPrompt";
import Index from "./pages/Index";
import About from "./pages/About";
import Festivals from "./pages/Festivals";
import FestivalDetails from "./pages/FestivalDetails";
import Ramnavami from "./pages/Ramnavami";
import Sports from "./pages/Sports";
import Gallery from "./pages/Gallery";
import Donation from "./pages/Donation";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsConditions from "./pages/TermsConditions";
import AdminLogin from "./pages/admin/Login";
import AdminOverview from "./pages/admin/Overview";
import ManageMembers from "./pages/admin/ManageMembers";
import ManageBlogs from "./pages/admin/ManageBlogs";
import ManageGallery from "./pages/admin/ManageGallery";
import ManageEvents from "./pages/admin/ManageEvents";
import ManageDonations from "./pages/admin/ManageDonations";
import ManageSports from "./pages/admin/ManageSports";
import ManageBanners from "./pages/admin/ManageBanners";
import ManageDocuments from "./pages/admin/ManageDocuments";
import ManageVideos from "./pages/admin/ManageVideos";
import ManageNotifications from "./pages/admin/ManageNotifications";
import AnalyticsDashboard from "./pages/admin/AnalyticsDashboard";
import ManageHeritage from "./pages/admin/ManageHeritage";
import GramUdyog from "./pages/GramUdyog";
import ManageGramUdyog from "./pages/admin/ManageGramUdyog";
import LekhaJokha from "./pages/LekhaJokha";
import ManageLekhaJokha from "./pages/admin/ManageLekhaJokha";
import ManageSocialLinks from "./pages/admin/ManageSocialLinks";
import Videos from "./pages/Videos";
import Contact from "./pages/Contact";
import CricketScores from "./pages/CricketScores";
import CricketMatchDetails from "./pages/CricketMatchDetails";
import SarkariJobs from "./pages/SarkariJobs";
import SarkariJobDetails from "./pages/SarkariJobDetails";
import NotFound from "./pages/NotFound";
import VoiceAssistant from "@/components/voice/VoiceAssistant";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <ReloadPrompt />
      <BrowserRouter>
        <InstallPWA />
        <NotificationPrompt />
        <AuthProvider>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<Index />} />
              <Route path="/about" element={<About />} />
              <Route path="/gram-udyog" element={<GramUdyog />} />
              <Route path="/lekha-jokha" element={<LekhaJokha />} />
              <Route path="/festivals" element={<Festivals />} />
              <Route path="/festivals/:id" element={<FestivalDetails />} />
              <Route path="/blogs" element={<Festivals />} />
              <Route path="/blogs/:id" element={<FestivalDetails />} />
              <Route path="/blog" element={<Festivals />} />
              <Route path="/blog/:id" element={<FestivalDetails />} />
              <Route path="/ramnavami" element={<Ramnavami />} />
              <Route path="/sports" element={<Sports />} />
              <Route path="/cricket" element={<CricketScores />} />
              <Route path="/cricket-scores" element={<CricketScores />} />
              <Route path="/cricket/:id" element={<CricketMatchDetails />} />
              <Route path="/jobs" element={<SarkariJobs />} />
              <Route path="/sarkari-jobs" element={<SarkariJobs />} />
              <Route path="/jobs/:id" element={<SarkariJobDetails />} />
              <Route path="/sarkari-jobs/:id" element={<SarkariJobDetails />} />
              <Route path="/gallery" element={<Gallery />} />
              <Route path="/videos" element={<Videos />} />
              <Route path="/donation" element={<Donation />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/contact-us" element={<Contact />} />
              <Route path="/privacy-policy" element={<PrivacyPolicy />} />
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/terms-conditions" element={<TermsConditions />} />
              <Route path="/terms" element={<TermsConditions />} />
            </Route>
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route element={<AdminLayout />}>
              <Route path="/admin/dashboard" element={<AdminOverview />} />
              <Route path="/admin/analytics" element={<AnalyticsDashboard />} />
              <Route path="/admin/social-links" element={<ManageSocialLinks />} />
              <Route path="/admin/heritage" element={<ManageHeritage />} />
              <Route path="/admin/notifications" element={<ManageNotifications />} />
              <Route path="/admin/lekha-jokha" element={<ManageLekhaJokha />} />
              <Route path="/admin/gram-udyog" element={<ManageGramUdyog />} />
              <Route path="/admin/documents" element={<ManageDocuments />} />
              <Route path="/admin/blogs" element={<ManageBlogs />} />
              <Route path="/admin/members" element={<ManageMembers />} />
              <Route path="/admin/gallery" element={<ManageGallery />} />
              <Route path="/admin/events" element={<ManageEvents />} />
              <Route path="/admin/sports" element={<ManageSports />} />
              <Route path="/admin/banners" element={<ManageBanners />} />
              <Route path="/admin/videos" element={<ManageVideos />} />
              <Route path="/admin/donations" element={<ManageDonations />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
          <VoiceAssistant />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;

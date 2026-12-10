import Hero from "@/components/home/Hero";
import ManagedVideosSection from "@/components/common/ManagedVideosSection";
import VillageIntro from "@/components/home/VillageIntro";
import GramUdyogPreview from "@/components/home/GramUdyogPreview";
import FestivalHighlights from "@/components/home/FestivalHighlights";
import GalleryPreview from "@/components/home/GalleryPreview";
import VillageHeritage from "@/components/home/VillageHeritage";
import DoctorsDirectory from "@/components/home/DoctorsDirectory";
import MapSection from "@/components/home/MapSection";
import SectionTracker from "@/components/analytics/SectionTracker";
import SEO from "@/components/common/SEO";

export default function Index() {
  return (
    <>
      <SEO
        title="Village Nohar, Gwalpara (Madhepura, Bihar) — Official Digital Portal"
        description="Official digital portal of Nohar Vikash Manch (Village Nohar, Gwalpara, Madhepura, Bihar). Discover rural development, festivals, public accounts, Live Cricket Scores, and Latest Sarkari Jobs & Results."
        keywords="nohar, gwalpara, nohar gwalpara, nohar vikash, nohar vikash manch, gram nohar, madhepura bihar, live cricket score, sarkari result, sarkari jobs, latest govt jobs 2026, admit card, नौहर, ग्वालपाड़ा, मधेपुरा, नोहर विकास मंच"
      />
      <SectionTracker sectionId="home-hero">
        <Hero />
      </SectionTracker>
      <ManagedVideosSection placement="home" heading="Videos" />
      <SectionTracker sectionId="home-intro">
        <VillageIntro />
      </SectionTracker>
      <SectionTracker sectionId="home-gram-udyog">
        <GramUdyogPreview />
      </SectionTracker>
      <SectionTracker sectionId="home-festivals">
        <FestivalHighlights />
      </SectionTracker>
      <SectionTracker sectionId="home-gallery">
        <GalleryPreview />
      </SectionTracker>
      <SectionTracker sectionId="home-heritage">
        <VillageHeritage />
      </SectionTracker>
      <SectionTracker sectionId="home-doctors">
        <DoctorsDirectory />
      </SectionTracker>
      <SectionTracker sectionId="home-map">
        <MapSection />
      </SectionTracker>
    </>
  );
}

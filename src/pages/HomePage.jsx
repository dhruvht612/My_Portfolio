import FuturisticHero from '../components/futuristic/FuturisticHero'
import FuturisticAbout from '../components/futuristic/FuturisticAbout'
import FuturisticProjectScene from '../components/futuristic/FuturisticProjectScene'
import FuturisticGithub from '../components/futuristic/FuturisticGithub'
import FuturisticExperience from '../components/futuristic/FuturisticExperience'
import FuturisticSkills from '../components/futuristic/FuturisticSkills'
import FuturisticContact from '../components/futuristic/FuturisticContact'

/* The full walk: the camera's six waypoints in order. GitHub telemetry shares
   waypoint 2 with the projects, so the camera holds on the network across both. */
export default function HomePage() {
  return (
    <>
      <FuturisticHero />
      <FuturisticAbout />
      <FuturisticProjectScene />
      <FuturisticGithub />
      <FuturisticExperience />
      <FuturisticSkills />
      <FuturisticContact />
    </>
  )
}

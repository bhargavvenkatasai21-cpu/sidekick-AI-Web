import SubMenu from '@/shared/ui/SubMenu'

export default function InterviewMenu() {
  return <SubMenu label="Interview" links={[['/interview', 'Practise'], ['/interview/resume', 'Resume score'], ['/interview/history', 'History']]} />
}

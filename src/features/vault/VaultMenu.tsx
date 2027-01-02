import SubMenu from '@/shared/ui/SubMenu'

export default function VaultMenu() {
  return <SubMenu label="Vault" links={[['/vault', 'My files'], ['/vault/friends', 'From friends'], ['/vault/nearby', 'Laptop to laptop']]} />
}

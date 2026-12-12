import { siteConfig } from './site-config';

/**
 * Official Hackers Colony channels.
 *
 * One list shared by the /tools page, the contact page, the footer and the
 * HiveMind `hco_resources` tool. Every URL also exists in `siteConfig.links`,
 * so a changed handle is updated once. No placeholder or guessed profiles.
 */
export interface HcoSocial {
  label: string;
  handle: string;
  /** Icon key resolved by the UI, kept out of data modules. */
  icon: 'youtube' | 'instagram' | 'facebook' | 'twitter' | 'discord' | 'github' | 'mail';
  url: string;
}

export const HCO_SOCIALS: HcoSocial[] = [
  {
    label: 'YouTube',
    handle: '@hackers_colony_tech',
    icon: 'youtube',
    url: siteConfig.links.youtube,
  },
  {
    label: 'YouTube Linux',
    handle: '@hackers_colony_linux',
    icon: 'youtube',
    url: siteConfig.links.youtubeLinux,
  },
  {
    label: 'YouTube Termux',
    handle: '@hackers_colony_termux',
    icon: 'youtube',
    url: siteConfig.links.youtubeTermux,
  },
  {
    label: 'Instagram',
    handle: '@hackers_colony_official',
    icon: 'instagram',
    url: siteConfig.links.instagram,
  },
  {
    label: 'Facebook',
    handle: 'Hackers Colony',
    icon: 'facebook',
    url: siteConfig.links.facebook,
  },
  {
    label: 'X',
    handle: '@Hackers_Colony',
    icon: 'twitter',
    url: siteConfig.links.twitter,
  },
  {
    label: 'Discord',
    handle: 'Join the server',
    icon: 'discord',
    url: siteConfig.links.discord,
  },
  {
    label: 'GitHub',
    handle: 'Hackerscolonyofficial',
    icon: 'github',
    url: siteConfig.links.github,
  },
  {
    label: 'Email',
    handle: 'hackerscolonynew@gmail.com',
    icon: 'mail',
    url: siteConfig.links.email,
  },
];

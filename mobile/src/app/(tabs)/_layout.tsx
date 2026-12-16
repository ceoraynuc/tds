import { NativeTabs } from 'expo-router/native-tabs';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';

export default function Tabs() {
  const { me } = useAuth();
  const unread = (me?.unread.messages ?? 0) + (me?.unread.notifications ?? 0);
  return (
    <NativeTabs tintColor={C.jade} minimizeBehavior="onScrollDown">
      <NativeTabs.Trigger name="discover">
        <NativeTabs.Trigger.Label>Discover</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="globe.asia.australia" md="explore" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="passes">
        <NativeTabs.Trigger.Label>Passes</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'ticket', selected: 'ticket.fill' }} md="confirmation_number" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="inbox">
        <NativeTabs.Trigger.Label>Inbox</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'tray', selected: 'tray.fill' }} md="inbox" />
        {unread > 0 && <NativeTabs.Trigger.Badge>{String(unread)}</NativeTabs.Trigger.Badge>}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }} md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

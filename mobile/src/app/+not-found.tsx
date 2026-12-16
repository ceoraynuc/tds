import { router } from 'expo-router';
import { Button, Empty } from '@/components/ui';

export default function NotFound() {
  return <Empty icon="search" title="This page moved" body="It may have been a link to an old conference." action={<Button title="Go to Discover" onPress={() => router.replace('/discover')} style={{ marginTop: 8 }} />} />;
}

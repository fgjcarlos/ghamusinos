// Activity detail page (/actividades/:id). Issue #366.

import { useParams } from 'react-router-dom';
import { ActivityDetailContainer } from '../features/activities';

export default function ActivityDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return <ActivityDetailContainer activityId={id ?? ''} />;
}

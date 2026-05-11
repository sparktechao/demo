import { Routes } from '@angular/router';
import { ChatComponent } from './chat/chat.component';
import { SubscribeComponent } from './subscribe/subscribe.component';

export const routes: Routes = [
  { path: '', component: ChatComponent },
  { path: 'subscribe', component: SubscribeComponent },
];

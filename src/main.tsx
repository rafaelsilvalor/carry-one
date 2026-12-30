import { App } from './ui/App';
import { mount } from './ui/mount';
import { keepForOffline } from './ui/offline';

mount(<App />);
keepForOffline();

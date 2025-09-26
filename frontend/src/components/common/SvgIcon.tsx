import React from 'react';
import { ViewStyle } from 'react-native';
import { SvgProps } from 'react-native-svg';

// Assets
import Home from '../../assets/home.svg';
import Dashboard from '../../assets/dashboard.svg';
import Requests from '../../assets/rental-request.svg';
import Listing from '../../assets/listing.svg';
import Cart from '../../assets/cart.svg';
import User from '../../assets/user.svg';
import Search from '../../assets/search.svg';
import Back from '../../assets/back.svg';
import ArrowRight from '../../assets/arrow-right.svg';
import Comments from '../../assets/comments.svg';
import Chat from '../../assets/chat.svg';

// Categories
import Electronics from '../../assets/electronics.svg';
import Tools from '../../assets/tool.svg';
import Photography from '../../assets/photography.svg';
import SportsFitness from '../../assets/sports-and-fitness.svg';
import HomeGarden from '../../assets/home-and-garden copy.svg';

const registry: Record<string, React.FC<SvgProps>> = {
  home: Home,
  dashboard: Dashboard,
  requests: Requests,
  listings: Listing,
  cart: Cart,
  user: User,
  search: Search,
  back: Back,
  'arrow-right': ArrowRight,
  comments: Comments,
  chat: Chat,
  // categories
  electronics: Electronics,
  tools: Tools,
  photography: Photography,
  'sports-fitness': SportsFitness,
  'home-garden': HomeGarden,
};

export interface SvgIconProps extends SvgProps {
  name: keyof typeof registry | string;
  size?: number;
  color?: string;
  style?: ViewStyle;
}

const SvgIcon: React.FC<SvgIconProps> = ({ name, size = 22, color, style, ...rest }) => {
  const Key = (registry as any)[name];
  if (!Key) return null;
  const svgProps = { width: size, height: size, ...(color ? { fill: color, stroke: color } : {}), style, ...rest } as any;
  return <Key {...svgProps} />;
};

export default SvgIcon; 
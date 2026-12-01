import LookCard from './LookCard';
import Reveal from './Reveal';
import convictionImg from '../assets/media/conviction.webp';
import growthImg from '../assets/media/growth.webp';
import clarityImg from '../assets/media/clarity.webp';

const looks = [
  {
    href: '/conviction',
    image: convictionImg,
    alt: 'A man wearing the black Conviction kaftan in a terracotta courtyard.',
    look: 'Look 01',
    tone: 'Black',
    toneColor: '#191a19',
    name: 'Conviction',
    price: '₦185,000',
  },
  {
    href: '/growth',
    image: growthImg,
    alt: 'A model in the deep olive Growth kaftan, with an elbow-length sleeve and antique gold buttons.',
    look: 'Look 02',
    tone: 'Deep Olive',
    toneColor: '#4b543b',
    name: 'Growth',
    price: '₦185,000',
  },
  {
    href: '/clarity',
    image: clarityImg,
    alt: 'A grey-bearded model in the stone grey Clarity kaftan with embroidery at the chest and cuffs.',
    look: 'Look 03',
    tone: 'Stone Grey',
    toneColor: '#8b8a86',
    name: 'Clarity',
    price: '₦185,000',
  },
];

export default function LooksGrid() {
  return (
    <div className="looks-grid">
      {looks.map((look, index) => (
        <Reveal key={look.name} variant="up" delay={index * 120} style={{ minWidth: 0 }}>
          <LookCard {...look} />
        </Reveal>
      ))}
    </div>
  );
}

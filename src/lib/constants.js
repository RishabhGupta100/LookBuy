import {
  Armchair, BedDouble, Bike, BookOpen, Building2, CookingPot, Fan, Mic, Music, Package,
  PartyPopper, Presentation, Shirt, Smartphone, Sun, Trees, Video, Waves,
} from 'lucide-react'

export const PRODUCT_CATEGORIES = [
  { value: 'electronics', label: 'Electronics', icon: Smartphone },
  { value: 'coolers', label: 'Coolers', icon: Fan },
  { value: 'books', label: 'Books', icon: BookOpen },
  { value: 'furniture', label: 'Furniture & gadda', icon: Armchair },
  { value: 'vehicles', label: 'Cycles & vehicles', icon: Bike },
  { value: 'hostel', label: 'Hostel essentials', icon: BedDouble },
  { value: 'clothing', label: 'Clothing', icon: Shirt },
  { value: 'other', label: 'Other', icon: Package },
]

export const SPACE_CATEGORIES = [
  { value: 'podcast', label: 'Podcast studio', icon: Mic },
  { value: 'studio', label: 'Photo studio', icon: Video },
  { value: 'rooftop', label: 'Rooftop', icon: Sun },
  { value: 'garden', label: 'Garden', icon: Trees },
  { value: 'kitchen', label: 'Kitchen', icon: CookingPot },
  { value: 'meeting', label: 'Meeting room', icon: Presentation },
  { value: 'practice', label: 'Practice room', icon: Music },
  { value: 'pool', label: 'Pool', icon: Waves },
  { value: 'event', label: 'Events', icon: PartyPopper },
  { value: 'other', label: 'Other', icon: Building2 },
]

export const CONDITIONS = [
  { value: 'new', label: 'Unused' },
  { value: 'like-new', label: 'Like new' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Well used' },
]

export const AMENITIES = ['Wi-Fi', 'Air conditioning', 'Parking', 'Power backup', 'Washroom', 'Changing room', 'Projector', 'Sound system', 'Lighting kit', 'Natural light', 'Lift access', 'Drinking water']

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export const labelOf = (list, value) => list.find((i) => i.value === value)?.label ?? value
export const iconOf = (list, value) => list.find((i) => i.value === value)?.icon ?? Package

export const LIMITS = { photos: 8, photoMB: 2, videoMB: 5 }

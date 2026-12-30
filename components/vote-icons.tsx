import { Heart, Star, X, type LucideProps } from 'lucide-react';

/** Solid versions for votes. The outlines are for everything else. */
export const HeartIcon = (props: LucideProps) => <Heart fill="currentColor" strokeWidth={0} {...props} />;
export const StarIcon = (props: LucideProps) => <Star fill="currentColor" strokeWidth={0} {...props} />;
export const NayIcon = (props: LucideProps) => <X strokeWidth={2.6} {...props} />;

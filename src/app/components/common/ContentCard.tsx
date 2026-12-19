interface ContentCardProps {
  title?: string;
  imageUrl?: string;
}

export function ContentCard({ title = "Conteúdo Rise", imageUrl }: ContentCardProps) {
  return (
    <div className="bg-rise-surface border border-rise-line rounded-lg overflow-hidden hover:border-rise-fg-4 transition-all group cursor-pointer">
      <div className="aspect-video bg-gradient-to-br from-brand/20 to-rise-surface flex items-center justify-center relative overflow-hidden">
        {imageUrl && (
          <img
            src={imageUrl}
            alt={title}
            className="w-full h-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-rise-surface to-transparent opacity-60" />
      </div>
      <div className="p-4">
        <p className="font-medium text-rise-fg text-[14px] line-clamp-2">
          {title}
        </p>
      </div>
    </div>
  );
}
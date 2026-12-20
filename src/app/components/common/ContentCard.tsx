interface ContentCardProps {
  title?: string;
  imageUrl?: string;
}

export function ContentCard({ title = "Conteúdo Rise", imageUrl }: ContentCardProps) {
  return (
    <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] overflow-hidden hover:border-rise-line-3 transition-colors group cursor-pointer">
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
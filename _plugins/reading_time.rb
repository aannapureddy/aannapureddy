# frozen_string_literal: true

# Liquid filter: {{ content | reading_time }} -> estimated minutes (min 1).
module ReadingTimeFilter
  WORDS_PER_MINUTE = 230

  def reading_time(input)
    words = input.to_s.gsub(/<[^>]*>/, " ").split.size
    [(words / WORDS_PER_MINUTE.to_f).ceil, 1].max
  end
end

Liquid::Template.register_filter(ReadingTimeFilter)

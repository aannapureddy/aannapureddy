# frozen_string_literal: true

# Numbers every post chronologically ("Issue Nº 7") unless it sets `issue:` itself.
module Dispatch
  class IssueNumbers < Jekyll::Generator
    safe true
    priority :high

    def generate(site)
      site.posts.docs.sort_by(&:date).each_with_index do |post, index|
        post.data["issue"] ||= index + 1
      end
    end
  end
end

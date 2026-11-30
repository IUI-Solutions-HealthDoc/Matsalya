import React from "react";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { BlogArticle } from "@/components/blog/blog-article";
import type { BlogPostItem } from "@/components/blog/types";
import { serverFetch } from "@/lib/api";

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const post = await serverFetch<BlogPostItem>(`/blog/${slug}`, [`blog:${slug}`], 3600);
    return {
      // A meta title is complete; a post title gets the layout's " | Matsalya IVF Hospital"
      title: post.meta_title ? { absolute: post.meta_title } : post.title,
      description: post.meta_description || post.excerpt || "Fertility guide from Matsalya IVF Hospital.",
    };
  } catch {
    return {
      title: "Article Not Found",
    };
  }
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  let post: BlogPostItem;

  try {
    post = await serverFetch<BlogPostItem>(`/blog/${slug}`, [`blog:${slug}`], 3600);
  } catch {
    notFound();
  }

  if (post.slug && post.slug !== slug) {
    redirect(`/blog/${post.slug}`);
  }

  return <BlogArticle post={post} />;
}

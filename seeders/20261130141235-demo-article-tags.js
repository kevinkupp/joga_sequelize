'use strict';

const articleTags = [
  {
    slug: 'introduction-to-ashtanga',
    tags: ['yogapractice', 'yogainspiration'],
    hasAuthor: true
  },
  {
    slug: 'morning-vinyasa-flow-routine',
    tags: ['yogapractice', 'wellness']
  },
  {
    slug: 'secrets-of-a-yoga-teacher',
    tags: ['nature', 'spiritual', 'sport'],
    hasAuthor: true
  }
];

module.exports = {
  async up(queryInterface, Sequelize) {
    const slugs = articleTags.map(({ slug }) => slug);
    const tagNames = [...new Set(articleTags.flatMap(({ tags }) => tags))];
    const [articles, tags, authors] = await Promise.all([
      queryInterface.sequelize.query(
        'SELECT id, slug FROM Articles WHERE slug IN (:slugs)',
        {
          replacements: { slugs },
          type: Sequelize.QueryTypes.SELECT
        }
      ),
      queryInterface.sequelize.query(
        'SELECT id, name FROM Tags WHERE name IN (:tagNames)',
        {
          replacements: { tagNames },
          type: Sequelize.QueryTypes.SELECT
        }
      ),
      queryInterface.sequelize.query(
        'SELECT id FROM Authors WHERE name = :name ORDER BY id LIMIT 1',
        {
          replacements: { name: 'Yoga Teacher' },
          type: Sequelize.QueryTypes.SELECT
        }
      )
    ]);

    const articlesBySlug = new Map(articles.map(article => [article.slug, article]));
    const tagsByName = new Map(tags.map(tag => [tag.name, tag]));
    const author = authors[0];

    for (const { slug, tags: names, hasAuthor } of articleTags) {
      if (!articlesBySlug.has(slug)) {
        throw new Error(`Article not found for seeding: ${slug}`);
      }
      for (const name of names) {
        if (!tagsByName.has(name)) {
          throw new Error(`Tag not found for seeding: ${name}`);
        }
      }
      if (hasAuthor && !author) {
        throw new Error('Author not found for seeding: Yoga Teacher');
      }
    }

    for (const { slug, hasAuthor } of articleTags) {
      if (hasAuthor) {
        await queryInterface.bulkUpdate(
          'Articles',
          { author_id: author.id },
          { slug }
        );
      }
    }

    const articleIds = [...articlesBySlug.values()].map(({ id }) => id);
    const existingLinks = await queryInterface.sequelize.query(
      'SELECT articleId, tagId FROM ArticleTags WHERE articleId IN (:articleIds)',
      {
        replacements: { articleIds },
        type: Sequelize.QueryTypes.SELECT
      }
    );
    const existingLinkKeys = new Set(
      existingLinks.map(({ articleId, tagId }) => `${articleId}:${tagId}`)
    );
    const rows = articleTags.flatMap(({ slug, tags: names }) =>
      names
        .map(name => ({
          articleId: articlesBySlug.get(slug).id,
          tagId: tagsByName.get(name).id,
          createdAt: new Date(),
          updatedAt: new Date()
        }))
        .filter(({ articleId, tagId }) => !existingLinkKeys.has(`${articleId}:${tagId}`))
    );

    if (rows.length > 0) {
      await queryInterface.bulkInsert('ArticleTags', rows);
    }
  },

  async down(queryInterface, Sequelize) {
    const slugs = articleTags.map(({ slug }) => slug);
    const tagNames = [...new Set(articleTags.flatMap(({ tags }) => tags))];
    const [articles, tags] = await Promise.all([
      queryInterface.sequelize.query(
        'SELECT id, slug FROM Articles WHERE slug IN (:slugs)',
        {
          replacements: { slugs },
          type: Sequelize.QueryTypes.SELECT
        }
      ),
      queryInterface.sequelize.query(
        'SELECT id, name FROM Tags WHERE name IN (:tagNames)',
        {
          replacements: { tagNames },
          type: Sequelize.QueryTypes.SELECT
        }
      )
    ]);

    const articlesBySlug = new Map(articles.map(article => [article.slug, article]));
    const tagsByName = new Map(tags.map(tag => [tag.name, tag]));
    const links = articleTags.flatMap(({ slug, tags: names }) =>
      names
        .filter(name => articlesBySlug.has(slug) && tagsByName.has(name))
        .map(name => ({
          articleId: articlesBySlug.get(slug).id,
          tagId: tagsByName.get(name).id
        }))
    );

    if (links.length > 0) {
      await queryInterface.bulkDelete('ArticleTags', {
        [Sequelize.Op.or]: links
      });
    }

    for (const { slug, hasAuthor } of articleTags) {
      if (hasAuthor && articlesBySlug.has(slug)) {
        await queryInterface.bulkUpdate('Articles', { author_id: 1 }, { slug });
      }
    }
  }
};
